// Package quiz: kuis per modul (syarat membuka tantangan).
//
// Aturan (SISTEM BADGE DAN NILAI): tiap percobaan mengundi soal dari bank soal modul,
// lulus jika benar >= quiz_pass_min, percobaan tidak dibatasi, poin = 2 per soal benar
// dari percobaan yang lulus. Setelah lulus, kuis tidak bisa diulang (poin tidak berubah).
//
// Jenis soal (lihat judge.go): pilihan ganda (single), pilih semua yang benar (multiple,
// checkbox), dan susun urutan (order, drag & drop). Multiple dan order dinilai semua-atau-tidak.
package quiz

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"slices"
	"strconv"
	"time"

	"github.com/lib/pq"

	"pyventure/internal/auth"
	"pyventure/internal/course"
	"pyventure/internal/httpx"
)

var (
	errAlreadyPassed = errors.New("sudah lulus")
	errNoQuestions   = errors.New("belum ada soal")
	errNotFound      = errors.New("tidak ditemukan")
	errFinished      = errors.New("sudah dikumpulkan")
	errIncomplete    = errors.New("belum semua dijawab")
)

type Rewarder interface {
	Award(ctx context.Context, userID string) ([]string, error)
}

type Handler struct {
	DB      *sql.DB
	Stages  *course.Repo
	Rewards Rewarder
}

func (h *Handler) Routes(mux *http.ServeMux, protect func(http.Handler) http.Handler) {
	mux.Handle("GET /api/stages/{slug}/quiz", protect(http.HandlerFunc(h.status)))
	mux.Handle("POST /api/stages/{slug}/quiz/attempts", protect(http.HandlerFunc(h.start)))
	mux.Handle("POST /api/quiz/attempts/{id}/submit", protect(http.HandlerFunc(h.submit)))
}

type Status struct {
	StageSlug     string `json:"stage_slug"`
	QuestionCount int    `json:"question_count"`
	PassMin       int    `json:"pass_min"`
	BankSize      int    `json:"bank_size"`
	Passed        bool   `json:"passed"`
	Score         int    `json:"score"`
	CorrectCount  int    `json:"correct_count"`
	Attempts      int    `json:"attempts"`        // percobaan yang sudah dikumpulkan
	OpenAttempt   *int64 `json:"open_attempt_id"` // percobaan yang sedang berjalan
}

type Option struct {
	ID      int    `json:"id"`
	Label   string `json:"label,omitempty"` // kosong untuk soal susun urutan (label bisa membocorkan urutan)
	Content string `json:"content"`
}

type Question struct {
	ID       int      `json:"id"`
	Position int      `json:"position"`
	Kind     string   `json:"kind"` // single | multiple | order
	Question string   `json:"question"`
	Code     string   `json:"code_snippet"`
	Options  []Option `json:"options"` // soal order: urutan awal teracak, tidak pernah langsung benar
}

type Attempt struct {
	ID        int64      `json:"attempt_id"`
	StartedAt time.Time  `json:"started_at"`
	Questions []Question `json:"questions"`
}

type Answer struct {
	QuestionID    int     `json:"question_id"`
	Kind          string  `json:"kind"`
	ChosenOption  int     `json:"chosen_option_id"`   // pilihan pertama (kompatibel dengan format lama)
	CorrectOption int     `json:"correct_option_id"`  // jawaban benar pertama
	Chosen        []int64 `json:"chosen_option_ids"`  // semua pilihan / urutan user
	Correct       []int64 `json:"correct_option_ids"` // semua jawaban benar / urutan benar
	IsCorrect     bool    `json:"is_correct"`
	Explanation   string  `json:"explanation"`
}

type Result struct {
	Passed       bool     `json:"passed"`
	CorrectCount int      `json:"correct_count"`
	Total        int      `json:"total"`
	PassMin      int      `json:"pass_min"`
	Score        int      `json:"score"`
	Answers      []Answer `json:"answers"`
	NewBadges    []string `json:"new_badges,omitempty"`
}

// openStage: modul harus ada dan tidak terkunci.
func (h *Handler) openStage(w http.ResponseWriter, r *http.Request) (*course.StageState, bool) {
	st, err := h.Stages.StageBySlug(r.Context(), auth.UserID(r.Context()), r.PathValue("slug"))
	switch {
	case errors.Is(err, course.ErrNotFound):
		httpx.Error(w, http.StatusNotFound, "modul tidak ditemukan")
	case err != nil:
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil modul")
	case st.State == course.StateLocked:
		httpx.Error(w, http.StatusForbidden, "modul ini masih terkunci, selesaikan modul sebelumnya dulu")
	default:
		return st, true
	}
	return nil, false
}

func (h *Handler) status(w http.ResponseWriter, r *http.Request) {
	st, ok := h.openStage(w, r)
	if !ok {
		return
	}
	s, err := h.loadStatus(r.Context(), auth.UserID(r.Context()), st)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil status kuis")
		return
	}
	httpx.JSON(w, http.StatusOK, s)
}

func (h *Handler) loadStatus(ctx context.Context, userID string, st *course.StageState) (*Status, error) {
	s := &Status{StageSlug: st.Slug}
	err := h.DB.QueryRowContext(ctx, `
		SELECT st.quiz_question_count, st.quiz_pass_min,
		       (SELECT COUNT(*) FROM quiz_questions q WHERE q.stage_id = st.id AND q.is_active),
		       (SELECT COUNT(*) FROM quiz_attempts a
		        WHERE a.stage_id = st.id AND a.profile_id = $2 AND a.finished_at IS NOT NULL),
		       (SELECT a.id FROM quiz_attempts a
		        WHERE a.stage_id = st.id AND a.profile_id = $2 AND a.finished_at IS NULL)
		FROM stages st WHERE st.id = $1`, st.ID, userID,
	).Scan(&s.QuestionCount, &s.PassMin, &s.BankSize, &s.Attempts, &s.OpenAttempt)
	if err != nil {
		return nil, err
	}
	err = h.DB.QueryRowContext(ctx, `
		SELECT score, correct_count FROM quiz_attempts
		WHERE stage_id = $1 AND profile_id = $2 AND passed
		ORDER BY finished_at DESC LIMIT 1`, st.ID, userID).Scan(&s.Score, &s.CorrectCount)
	if err == nil {
		s.Passed = true
	} else if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}
	return s, nil
}

// start melanjutkan percobaan yang sedang berjalan, atau membuat percobaan baru
// dengan soal acak dari bank soal. Kunci jawaban tidak pernah dikirim di sini.
func (h *Handler) start(w http.ResponseWriter, r *http.Request) {
	st, ok := h.openStage(w, r)
	if !ok {
		return
	}
	userID := auth.UserID(r.Context())
	id, err := h.openOrCreate(r.Context(), userID, st)
	switch {
	case errors.Is(err, errAlreadyPassed):
		httpx.Error(w, http.StatusConflict, "kuis modul ini sudah lulus")
		return
	case errors.Is(err, errNoQuestions):
		httpx.Error(w, http.StatusConflict, "modul ini belum punya soal kuis")
		return
	case err != nil:
		httpx.Error(w, http.StatusInternalServerError, "gagal memulai kuis")
		return
	}
	a, err := h.loadAttempt(r.Context(), id)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil soal kuis")
		return
	}
	httpx.JSON(w, http.StatusOK, a)
}

func (h *Handler) openOrCreate(ctx context.Context, userID string, st *course.StageState) (int64, error) {
	if st.QuizPassed {
		return 0, errAlreadyPassed
	}
	tx, err := h.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	var id int64
	err = tx.QueryRowContext(ctx, `
		INSERT INTO quiz_attempts (profile_id, stage_id) VALUES ($1, $2)
		ON CONFLICT (profile_id, stage_id) WHERE finished_at IS NULL DO NOTHING
		RETURNING id`, userID, st.ID).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) { // sudah ada percobaan berjalan -> lanjutkan
		err = tx.QueryRowContext(ctx, `
			SELECT id FROM quiz_attempts
			WHERE profile_id = $1 AND stage_id = $2 AND finished_at IS NULL`, userID, st.ID).Scan(&id)
		if err != nil {
			return 0, err
		}
		return id, tx.Commit()
	}
	if err != nil {
		return 0, err
	}

	res, err := tx.ExecContext(ctx, `
		INSERT INTO quiz_attempt_answers (attempt_id, question_id, position)
		SELECT $1, q.id, ROW_NUMBER() OVER (ORDER BY random())
		FROM (SELECT id FROM (
		          SELECT id, kind, ROW_NUMBER() OVER (PARTITION BY kind ORDER BY random()) AS rk
		          FROM quiz_questions WHERE stage_id = $2 AND is_active) b
		      -- satu soal tiap jenis non-single (checkbox, susun urutan) selalu ikut, sisanya pilihan
		      -- ganda; soal non-single lain hanya dipakai bila pilihan ganda tidak cukup
		      ORDER BY (b.kind <> 'single' AND b.rk = 1) DESC, (b.kind = 'single') DESC, random()
		      LIMIT (SELECT quiz_question_count FROM stages WHERE id = $2)) q`, id, st.ID)
	if err != nil {
		return 0, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return 0, errNoQuestions
	}
	return id, tx.Commit()
}

func (h *Handler) loadAttempt(ctx context.Context, id int64) (*Attempt, error) {
	a := &Attempt{ID: id, Questions: []Question{}}
	if err := h.DB.QueryRowContext(ctx, `SELECT started_at FROM quiz_attempts WHERE id = $1`, id).Scan(&a.StartedAt); err != nil {
		return nil, err
	}
	// Soal susun urutan: pilihan diacak tetap per percobaan (md5), supaya urutan sama saat
	// halaman dimuat ulang; jenis lain urut label A, B, C, ...
	rows, err := h.DB.QueryContext(ctx, `
		SELECT q.id, x.position, q.kind, q.question, q.code_snippet, o.id, o.label, o.content,
		       COALESCE(o.sort_order, 0)
		FROM quiz_attempt_answers x
		JOIN quiz_questions q ON q.id = x.question_id
		JOIN quiz_options o ON o.question_id = q.id
		WHERE x.attempt_id = $1
		ORDER BY x.position,
		         CASE WHEN q.kind = 'order' THEN md5(o.id::text || ':' || x.attempt_id::text) ELSE o.label END`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	sortOrder := map[int64]int{} // id pilihan -> urutan benar (soal order)
	for rows.Next() {
		var q Question
		var o Option
		var so int
		if err := rows.Scan(&q.ID, &q.Position, &q.Kind, &q.Question, &q.Code, &o.ID, &o.Label, &o.Content, &so); err != nil {
			return nil, err
		}
		if n := len(a.Questions); n == 0 || a.Questions[n-1].ID != q.ID {
			q.Options = []Option{}
			a.Questions = append(a.Questions, q)
		}
		last := &a.Questions[len(a.Questions)-1]
		if q.Kind == KindOrder {
			o.Label = ""
			sortOrder[int64(o.ID)] = so
		}
		last.Options = append(last.Options, o)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	for i := range a.Questions {
		if q := &a.Questions[i]; q.Kind == KindOrder {
			q.Options = startOrder(q.Options, sortOrder)
		}
	}
	return a, nil
}

// startOrder: urutan awal soal susun urutan tidak boleh kebetulan sudah benar.
func startOrder(opts []Option, sortOrder map[int64]int) []Option {
	shown := make([]int64, len(opts))
	byID := make(map[int64]Option, len(opts))
	for i, o := range opts {
		shown[i] = int64(o.ID)
		byID[int64(o.ID)] = o
	}
	key := slices.Clone(shown)
	slices.SortStableFunc(key, func(a, b int64) int { return sortOrder[a] - sortOrder[b] })
	out := make([]Option, 0, len(opts))
	for _, id := range unsolvedOrder(shown, key) {
		out = append(out, byID[id])
	}
	return out
}

// submit menilai percobaan: hanya pemilik, sekali saja, semua soal wajib dijawab,
// dan setiap jawaban harus salah satu opsi dari soal itu.
func (h *Handler) submit(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		httpx.Error(w, http.StatusBadRequest, "id percobaan tidak valid")
		return
	}
	var req struct {
		// question_id -> option_id (single) atau [option_id, ...] (multiple: pilihan, order: urutan)
		Answers map[string]json.RawMessage `json:"answers"`
	}
	if err := httpx.Decode(w, r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	answers := map[int][]int64{}
	for k, v := range req.Answers {
		qid, err := strconv.Atoi(k)
		if err != nil {
			httpx.Error(w, http.StatusBadRequest, "id soal tidak valid")
			return
		}
		if answers[qid], err = parseAnswer(v); err != nil {
			httpx.Error(w, http.StatusBadRequest, "format jawaban soal "+k+" tidak valid")
			return
		}
	}

	userID := auth.UserID(r.Context())
	res, err := h.grade(r.Context(), userID, id, answers)
	switch {
	case errors.Is(err, errNotFound):
		httpx.Error(w, http.StatusNotFound, "percobaan kuis tidak ditemukan")
		return
	case errors.Is(err, errFinished):
		httpx.Error(w, http.StatusConflict, "percobaan ini sudah dikumpulkan, mulai percobaan baru")
		return
	case errors.Is(err, errIncomplete):
		httpx.Error(w, http.StatusBadRequest, "semua soal wajib dijawab dengan pilihan yang tersedia (soal susun urutan: semua langkah)")
		return
	case err != nil:
		httpx.Error(w, http.StatusInternalServerError, "gagal menilai kuis")
		return
	}
	if res.Passed {
		if res.NewBadges, err = h.Rewards.Award(r.Context(), userID); err != nil {
			log.Printf("award badge: %v", err)
		}
	}
	httpx.JSON(w, http.StatusOK, res)
}

func (h *Handler) grade(ctx context.Context, userID string, id int64, answers map[int][]int64) (*Result, error) {
	tx, err := h.DB.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	var owner string
	var finished bool
	res := &Result{Answers: []Answer{}}
	err = tx.QueryRowContext(ctx, `
		SELECT a.profile_id, a.finished_at IS NOT NULL, st.quiz_pass_min
		FROM quiz_attempts a JOIN stages st ON st.id = a.stage_id
		WHERE a.id = $1 FOR UPDATE OF a`, id).Scan(&owner, &finished, &res.PassMin)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && owner != userID) {
		return nil, errNotFound
	}
	if err != nil {
		return nil, err
	}
	if finished {
		return nil, errFinished
	}

	// key: id pilihan benar (single/multiple) atau semua id dalam urutan benar (order).
	rows, err := tx.QueryContext(ctx, `
		SELECT q.id, q.kind, q.points, q.explanation,
		       ARRAY(SELECT o.id FROM quiz_options o WHERE o.question_id = q.id ORDER BY o.label),
		       ARRAY(SELECT o.id FROM quiz_options o
		             WHERE o.question_id = q.id AND (q.kind = 'order' OR o.is_correct)
		             ORDER BY o.sort_order NULLS LAST, o.label)
		FROM quiz_attempt_answers x JOIN quiz_questions q ON q.id = x.question_id
		WHERE x.attempt_id = $1 ORDER BY x.position`, id)
	if err != nil {
		return nil, err
	}
	type graded struct {
		Answer
		points int
	}
	var all []graded
	for rows.Next() {
		var g graded
		var optionIDs, key pq.Int64Array
		if err := rows.Scan(&g.QuestionID, &g.Kind, &g.points, &g.Explanation, &optionIDs, &key); err != nil {
			rows.Close()
			return nil, err
		}
		chosen := answers[g.QuestionID]
		correct, valid := judge(g.Kind, chosen, optionIDs, key)
		if !valid {
			rows.Close()
			return nil, errIncomplete
		}
		g.Chosen, g.Correct, g.IsCorrect = chosen, []int64(key), correct
		g.ChosenOption = int(chosen[0])
		if len(key) > 0 {
			g.CorrectOption = int(key[0])
		}
		all = append(all, g)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(answers) != len(all) {
		return nil, errIncomplete
	}

	for _, g := range all {
		if _, err := tx.ExecContext(ctx, `
			UPDATE quiz_attempt_answers SET option_id = $3, option_ids = $4, is_correct = $5, answered_at = now()
			WHERE attempt_id = $1 AND question_id = $2`, id, g.QuestionID, g.ChosenOption, pq.Int64Array(g.Chosen), g.IsCorrect); err != nil {
			return nil, err
		}
		if g.IsCorrect {
			res.CorrectCount++
			res.Score += g.points
		}
		res.Answers = append(res.Answers, g.Answer)
	}
	res.Total = len(all)
	res.Passed = res.CorrectCount >= res.PassMin
	if _, err := tx.ExecContext(ctx, `
		UPDATE quiz_attempts SET finished_at = now(), correct_count = $2, score = $3, passed = $4
		WHERE id = $1`, id, res.CorrectCount, res.Score, res.Passed); err != nil {
		return nil, err
	}
	return res, tx.Commit()
}

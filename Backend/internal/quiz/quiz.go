// Package quiz: kuis pilihan ganda per modul (syarat membuka tantangan).
//
// Aturan (SISTEM BADGE DAN NILAI): tiap percobaan mengundi soal dari bank soal modul,
// lulus jika benar >= quiz_pass_min, percobaan tidak dibatasi, poin = 2 per soal benar
// dari percobaan yang lulus. Setelah lulus, kuis tidak bisa diulang (poin tidak berubah).
package quiz

import (
	"context"
	"database/sql"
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
	Label   string `json:"label"`
	Content string `json:"content"`
}

type Question struct {
	ID       int      `json:"id"`
	Position int      `json:"position"`
	Question string   `json:"question"`
	Code     string   `json:"code_snippet"`
	Options  []Option `json:"options"`
}

type Attempt struct {
	ID        int64      `json:"attempt_id"`
	StartedAt time.Time  `json:"started_at"`
	Questions []Question `json:"questions"`
}

type Answer struct {
	QuestionID    int    `json:"question_id"`
	ChosenOption  int    `json:"chosen_option_id"`
	CorrectOption int    `json:"correct_option_id"`
	IsCorrect     bool   `json:"is_correct"`
	Explanation   string `json:"explanation"`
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
		FROM (SELECT id FROM quiz_questions
		      WHERE stage_id = $2 AND is_active
		      ORDER BY random()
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
	rows, err := h.DB.QueryContext(ctx, `
		SELECT q.id, x.position, q.question, q.code_snippet, o.id, o.label, o.content
		FROM quiz_attempt_answers x
		JOIN quiz_questions q ON q.id = x.question_id
		JOIN quiz_options o ON o.question_id = q.id
		WHERE x.attempt_id = $1
		ORDER BY x.position, o.label`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var q Question
		var o Option
		if err := rows.Scan(&q.ID, &q.Position, &q.Question, &q.Code, &o.ID, &o.Label, &o.Content); err != nil {
			return nil, err
		}
		if n := len(a.Questions); n == 0 || a.Questions[n-1].ID != q.ID {
			q.Options = []Option{}
			a.Questions = append(a.Questions, q)
		}
		last := &a.Questions[len(a.Questions)-1]
		last.Options = append(last.Options, o)
	}
	return a, rows.Err()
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
		Answers map[string]int `json:"answers"` // question_id -> option_id
	}
	if err := httpx.Decode(w, r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	answers := map[int]int{}
	for k, v := range req.Answers {
		qid, err := strconv.Atoi(k)
		if err != nil {
			httpx.Error(w, http.StatusBadRequest, "id soal tidak valid")
			return
		}
		answers[qid] = v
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
		httpx.Error(w, http.StatusBadRequest, "semua soal wajib dijawab dengan salah satu pilihan yang tersedia")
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

func (h *Handler) grade(ctx context.Context, userID string, id int64, answers map[int]int) (*Result, error) {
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

	rows, err := tx.QueryContext(ctx, `
		SELECT q.id, q.points, q.explanation,
		       (SELECT o.id FROM quiz_options o WHERE o.question_id = q.id AND o.is_correct),
		       ARRAY(SELECT o.id FROM quiz_options o WHERE o.question_id = q.id)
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
		var correct sql.NullInt64
		var optionIDs pq.Int64Array
		if err := rows.Scan(&g.QuestionID, &g.points, &g.Explanation, &correct, &optionIDs); err != nil {
			rows.Close()
			return nil, err
		}
		chosen, ok := answers[g.QuestionID]
		if !ok || !slices.Contains(optionIDs, int64(chosen)) {
			rows.Close()
			return nil, errIncomplete
		}
		g.ChosenOption, g.CorrectOption = chosen, int(correct.Int64)
		g.IsCorrect = correct.Valid && chosen == g.CorrectOption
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
			UPDATE quiz_attempt_answers SET option_id = $3, is_correct = $4, answered_at = now()
			WHERE attempt_id = $1 AND question_id = $2`, id, g.QuestionID, g.ChosenOption, g.IsCorrect); err != nil {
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

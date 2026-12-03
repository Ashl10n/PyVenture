package course

import (
	"context"
	"database/sql"
	"errors"
	"strconv"

	"github.com/lib/pq"
)

var ErrNotFound = errors.New("not found")

type Repo struct{ DB *sql.DB }

// states menghitung status SEMUA modul milik satu user dalam satu query.
//
// Urutan global = (nomor level, posisi stage). Aturan:
//   - modul pertama selalu terbuka;
//   - modul berikutnya terbuka kalau modul sebelumnya (LAG) sudah selesai;
//   - modul selesai bila kuisnya lulus (jika punya kuis) DAN semua tantangannya Success;
//     modul tanpa tantangan & tanpa kuis selesai bila semua sub-materinya ditandai;
//     kosong semua dianggap selesai agar tidak menghalangi jalur.
func (r *Repo) states(ctx context.Context, userID string) ([]StageState, error) {
	rows, err := r.DB.QueryContext(ctx, `
		WITH ordered AS (
			SELECT s.id, s.slug, s.title, s.description, s.position,
			       COALESCE(s.module_number, 0) AS module_number, s.chapter_title,
			       s.learning_objectives, s.total_minutes,
			       l.number AS level_number, l.title AS level_title, l.description AS level_description,
			       ROW_NUMBER() OVER (ORDER BY l.number, s.position) AS seq
			FROM stages s JOIN levels l ON l.id = s.level_id
		),
		ex AS (
			SELECT e.stage_id, COUNT(*) AS total, COUNT(p.solved_at) AS solved
			FROM exercises e
			LEFT JOIN exercise_progress p ON p.exercise_id = e.id AND p.profile_id = $1
			WHERE e.stage_id IS NOT NULL AND e.is_public
			GROUP BY e.stage_id
		),
		sec AS (
			SELECT ms.stage_id, COUNT(*) AS total, COUNT(sp.completed_at) AS done
			FROM module_sections ms
			LEFT JOIN section_progress sp ON sp.section_id = ms.id AND sp.profile_id = $1
			GROUP BY ms.stage_id
		),
		quiz AS (
			SELECT q.stage_id,
			       EXISTS (SELECT 1 FROM quiz_attempts a
			               WHERE a.profile_id = $1 AND a.stage_id = q.stage_id AND a.passed) AS passed
			FROM quiz_questions q WHERE q.is_active
			GROUP BY q.stage_id
		),
		stat AS (
			SELECT o.*,
			       COALESCE(ex.total, 0)  AS ex_total,  COALESCE(ex.solved, 0) AS ex_solved,
			       COALESCE(sec.total, 0) AS sec_total, COALESCE(sec.done, 0)  AS sec_done,
			       quiz.stage_id IS NOT NULL AS quiz_required, COALESCE(quiz.passed, false) AS quiz_passed
			FROM ordered o
			LEFT JOIN ex   ON ex.stage_id   = o.id
			LEFT JOIN sec  ON sec.stage_id  = o.id
			LEFT JOIN quiz ON quiz.stage_id = o.id
		),
		fin AS (
			SELECT stat.*,
			       CASE WHEN ex_total > 0 OR quiz_required
			                THEN (NOT quiz_required OR quiz_passed) AND ex_solved = ex_total
			            WHEN sec_total > 0 THEN sec_done = sec_total
			            ELSE true END AS completed
			FROM stat
		)
		SELECT level_number, level_title, level_description, id, slug, title, description, position,
		       module_number, chapter_title, learning_objectives, total_minutes,
		       ex_total, ex_solved, sec_total, sec_done, quiz_required, quiz_passed, completed,
		       COALESCE(LAG(completed) OVER (ORDER BY seq), true) AS prev_completed
		FROM fin ORDER BY seq`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []StageState{}
	for rows.Next() {
		var s StageState
		var completed, prevCompleted bool
		if err := rows.Scan(&s.LevelNumber, &s.LevelTitle, &s.LevelDescription, &s.ID, &s.Slug, &s.Title,
			&s.Description, &s.Position, &s.ModuleNumber, &s.ChapterTitle, pq.Array(&s.LearningObjectives),
			&s.TotalMinutes, &s.ExercisesTotal, &s.ExercisesSolved, &s.SectionsTotal, &s.SectionsDone,
			&s.QuizRequired, &s.QuizPassed, &completed, &prevCompleted); err != nil {
			return nil, err
		}
		if s.LearningObjectives == nil {
			s.LearningObjectives = []string{}
		}
		switch {
		case !prevCompleted:
			s.State = StateLocked
		case completed:
			s.State = StateCompleted
		default:
			s.State = StateUnlocked
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

func (r *Repo) Map(ctx context.Context, userID string) ([]MapLevel, error) {
	st, err := r.states(ctx, userID)
	if err != nil {
		return nil, err
	}
	return GroupByLevel(st), nil
}

func (r *Repo) StageBySlug(ctx context.Context, userID, slug string) (*StageState, error) {
	return r.findStage(ctx, userID, func(s StageState) bool { return s.Slug == slug })
}

func (r *Repo) stageByID(ctx context.Context, userID string, id int) (*StageState, error) {
	return r.findStage(ctx, userID, func(s StageState) bool { return s.ID == id })
}

func (r *Repo) findStage(ctx context.Context, userID string, match func(StageState) bool) (*StageState, error) {
	st, err := r.states(ctx, userID)
	if err != nil {
		return nil, err
	}
	for i := range st {
		if match(st[i]) {
			return &st[i], nil
		}
	}
	return nil, ErrNotFound
}

var tierLetter = map[string]string{"beginner": "E", "intermediate": "M", "advanced": "H"}

// Challenges mengembalikan semua tantangan sebuah modul, diurutkan per tingkat
// (E -> M -> H) lalu urutan latihan, lengkap dengan kode (E1, E2, M1, ...) dan status.
//
// Aturan kunci berurutan: tantangan yang sudah Success = done; yang pertama belum
// selesai = current; sisanya = locked. Bila modul terkunci atau kuisnya belum lulus,
// semua yang belum selesai locked.
func (r *Repo) Challenges(ctx context.Context, userID string, st *StageState) ([]ExerciseItem, error) {
	rows, err := r.DB.QueryContext(ctx, `
		SELECT e.id, e.slug, e.title, e.difficulty, e.xp, e.estimated_minutes,
		       COALESCE(p.points_awarded, 0), p.solved_at IS NOT NULL, p.first_submit_at IS NOT NULL
		FROM exercises e
		LEFT JOIN exercise_progress p ON p.exercise_id = e.id AND p.profile_id = $2
		WHERE e.stage_id = $1 AND e.is_public
		ORDER BY CASE e.difficulty WHEN 'beginner' THEN 1 WHEN 'intermediate' THEN 2 ELSE 3 END,
		         e.order_index, e.id`, st.ID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	open := st.ChallengesOpen()
	out := []ExerciseItem{}
	perTier := map[string]int{}
	foundCurrent := false
	for rows.Next() {
		var it ExerciseItem
		if err := rows.Scan(&it.ID, &it.Slug, &it.Title, &it.Difficulty, &it.XP, &it.Minutes,
			&it.Points, &it.Solved, &it.Attempted); err != nil {
			return nil, err
		}
		letter := tierLetter[it.Difficulty]
		perTier[letter]++
		it.Code = letter + strconv.Itoa(perTier[letter])

		switch {
		case it.Solved:
			it.State = ChallengeDone
		case open && !foundCurrent:
			it.State = ChallengeCurrent
			foundCurrent = true
		default:
			it.State = ChallengeLocked
		}
		out = append(out, it)
	}
	return out, rows.Err()
}

// exerciseStage mengembalikan modul pemilik sebuah tantangan publik.
func (r *Repo) exerciseStage(ctx context.Context, userID, where string, arg any) (*StageState, error) {
	var stageID sql.NullInt64
	err := r.DB.QueryRowContext(ctx, `SELECT stage_id FROM exercises WHERE is_public AND `+where, arg).Scan(&stageID)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && !stageID.Valid) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return r.stageByID(ctx, userID, int(stageID.Int64))
}

// ExerciseContext menyusun data header halaman eksekusi kode untuk satu tantangan.
func (r *Repo) ExerciseContext(ctx context.Context, userID, exerciseSlug string) (*ExerciseContext, error) {
	st, err := r.exerciseStage(ctx, userID, "slug = $1", exerciseSlug)
	if err != nil {
		return nil, err
	}
	chs, err := r.Challenges(ctx, userID, st)
	if err != nil {
		return nil, err
	}
	c := &ExerciseContext{
		TrackTitle: st.LevelTitle, LevelNumber: st.LevelNumber, Bab: st.ModuleNumber,
		StageSlug: st.Slug, StageTitle: st.Title, Challenges: chs, StageLocked: st.State == StateLocked,
	}
	for _, it := range chs {
		if it.Slug == exerciseSlug {
			c.Code = it.Code
		}
	}
	return c, nil
}

func (r *Repo) Sections(ctx context.Context, userID string, stageID int) ([]Section, error) {
	rows, err := r.DB.QueryContext(ctx, `
		SELECT ms.id, ms.position, ms.title, ms.content,
		       COALESCE(sp.completed_at IS NOT NULL, false), COALESCE(sp.note, '')
		FROM module_sections ms
		LEFT JOIN section_progress sp ON sp.section_id = ms.id AND sp.profile_id = $2
		WHERE ms.stage_id = $1
		ORDER BY ms.position`, stageID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Section{}
	for rows.Next() {
		var s Section
		if err := rows.Scan(&s.ID, &s.Position, &s.Title, &s.Content, &s.Done, &s.Note); err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// SectionStageID mengembalikan modul pemilik sebuah sub-materi.
func (r *Repo) SectionStageID(ctx context.Context, sectionID int) (int, error) {
	var stageID int
	err := r.DB.QueryRowContext(ctx, `SELECT stage_id FROM module_sections WHERE id = $1`, sectionID).Scan(&stageID)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, ErrNotFound
	}
	return stageID, err
}

// StageUnlocked dipakai handler Note/Complete agar sub-materi modul yang
// masih terkunci tidak bisa dimanipulasi.
func (r *Repo) StageUnlocked(ctx context.Context, userID string, stageID int) (bool, error) {
	st, err := r.stageByID(ctx, userID, stageID)
	if err != nil {
		return false, err
	}
	return st.State != StateLocked, nil
}

// ExerciseUnlocked memenuhi interface learning.Gate. Tantangan boleh dibuka bila
// modulnya terbuka, kuisnya lulus, dan tantangan itu tidak berstatus locked.
// Tantangan tanpa modul (atau bukan publik) tidak bisa dibuka lewat Learning.
func (r *Repo) ExerciseUnlocked(ctx context.Context, userID string, exerciseID int) (bool, error) {
	st, err := r.exerciseStage(ctx, userID, "id = $1", exerciseID)
	if errors.Is(err, ErrNotFound) {
		return false, nil
	}
	if err != nil || !st.ChallengesOpen() {
		return false, err
	}
	items, err := r.Challenges(ctx, userID, st)
	if err != nil {
		return false, err
	}
	for _, it := range items {
		if it.ID == exerciseID {
			return it.State != ChallengeLocked, nil
		}
	}
	return false, nil
}

// SaveNote = upsert: baris dibuat kalau belum ada, kalau sudah ada hanya catatannya yang berubah.
func (r *Repo) SaveNote(ctx context.Context, userID string, sectionID int, note string) error {
	_, err := r.DB.ExecContext(ctx, `
		INSERT INTO section_progress (profile_id, section_id, note)
		VALUES ($1, $2, $3)
		ON CONFLICT (profile_id, section_id)
		DO UPDATE SET note = EXCLUDED.note, updated_at = now()`, userID, sectionID, note)
	return err
}

// CompleteSection idempotent: menandai berkali-kali tidak mengubah waktu selesai pertama.
func (r *Repo) CompleteSection(ctx context.Context, userID string, sectionID int) error {
	_, err := r.DB.ExecContext(ctx, `
		INSERT INTO section_progress (profile_id, section_id, completed_at)
		VALUES ($1, $2, now())
		ON CONFLICT (profile_id, section_id)
		DO UPDATE SET completed_at = COALESCE(section_progress.completed_at, now()), updated_at = now()`,
		userID, sectionID)
	return err
}

// Progress = ringkasan dashboard: XP (dari view user_scores), level, modul, badge.
func (r *Repo) Progress(ctx context.Context, userID string) (*Progress, error) {
	p := &Progress{Badges: []Badge{}}
	err := r.DB.QueryRowContext(ctx, `
		SELECT username, xp, exercises_solved,
		       (SELECT COUNT(*) FROM section_progress WHERE profile_id = $1 AND completed_at IS NOT NULL)
		FROM user_scores WHERE profile_id = $1`, userID,
	).Scan(&p.Username, &p.TotalXP, &p.ExercisesSolved, &p.SectionsDone)
	if err != nil {
		return nil, err
	}
	p.Level, p.LevelName, p.LevelStartXP, p.NextLevelXP = LevelFor(p.TotalXP)

	st, err := r.states(ctx, userID)
	if err != nil {
		return nil, err
	}
	p.StagesTotal = len(st)
	for _, s := range st {
		switch {
		case s.State == StateCompleted:
			p.StagesCompleted++
		case s.State == StateUnlocked && p.CurrentStage == "":
			p.CurrentStage, p.CurrentStageTitle = s.Slug, s.Title
		}
	}

	rows, err := r.DB.QueryContext(ctx, `
		SELECT b.code, b.name, b.category, b.description, ub.earned_at
		FROM badges b
		LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.profile_id = $1
		ORDER BY b.position`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var b Badge
		if err := rows.Scan(&b.Code, &b.Name, &b.Category, &b.Description, &b.EarnedAt); err != nil {
			return nil, err
		}
		p.Badges = append(p.Badges, b)
	}
	return p, rows.Err()
}

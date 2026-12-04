package competition

import (
	"context"
	"database/sql"
	"errors"

	"github.com/lib/pq"

	"pyventure/internal/learning"
)

var (
	ErrNotFound  = errors.New("not found")
	ErrNoProblem = errors.New("problem not found")
)

type Repo struct{ DB *sql.DB }

// Kolom ringkasan kompetisi; $1 = user yang login. Kompetisi private hanya
// terlihat oleh pembuatnya dan pesertanya.
const selectCompetition = `
	SELECT c.id, c.slug, c.title, c.subtitle, c.description, c.created_as, c.access, c.python_version,
	       c.rules, c.scoring_rules, c.prize_pool, c.reward_note, c.starts_at, c.ends_at, now(),
	       (SELECT COUNT(*) FROM competition_problems p WHERE p.competition_id = c.id),
	       (SELECT COALESCE(SUM(p.points), 0) FROM competition_problems p WHERE p.competition_id = c.id),
	       (SELECT COUNT(*) FROM competition_participants x WHERE x.competition_id = c.id),
	       EXISTS (SELECT 1 FROM competition_participants x WHERE x.competition_id = c.id AND x.profile_id = $1),
	       c.created_by IS NOT NULL AND c.created_by = $1,
	       CASE WHEN c.created_by = $1 THEN COALESCE(c.invite_code, '') ELSE '' END,
	       c.freeze_minutes, c.cancelled_at IS NOT NULL
	FROM competitions c
	WHERE (c.access = 'public' OR c.created_by = $1
	       OR EXISTS (SELECT 1 FROM competition_participants x WHERE x.competition_id = c.id AND x.profile_id = $1))`

func scanCompetition(row interface{ Scan(...any) error }) (Competition, error) {
	var c Competition
	var now = c.StartsAt
	var cancelled bool
	err := row.Scan(&c.ID, &c.Slug, &c.Title, &c.Subtitle, &c.Description, &c.CreatedAs, &c.Access,
		&c.PythonVersion, pq.Array(&c.Rules), pq.Array(&c.ScoringRules), &c.PrizePool, &c.RewardNote,
		&c.StartsAt, &c.EndsAt, &now, &c.ProblemCount, &c.MaxScore, &c.ParticipantCount, &c.Joined, &c.IsOwner,
		&c.InviteCode, &c.FreezeMinutes, &cancelled)
	if c.Rules == nil {
		c.Rules = []string{}
	}
	if c.ScoringRules == nil {
		c.ScoringRules = []string{}
	}
	c.Prizes = []Prize{}
	c.State = stateAt(now, c.StartsAt, c.EndsAt)
	if cancelled {
		c.State = StateCancelled
	}
	c.FreezeAt = freezeAt(c.EndsAt, c.FreezeMinutes)
	c.now = now
	return c, err
}

// prizes mengambil hadiah per peringkat (urut peringkat).
func (r *Repo) prizes(ctx context.Context, competitionID int) ([]Prize, error) {
	rows, err := r.DB.QueryContext(ctx, `
		SELECT rank_from, xp, reward FROM competition_prizes
		WHERE competition_id = $1 ORDER BY rank_from`, competitionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Prize{}
	for rows.Next() {
		var p Prize
		if err := rows.Scan(&p.Rank, &p.XP, &p.Note); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func (r *Repo) List(ctx context.Context, userID string) ([]Competition, error) {
	rows, err := r.DB.QueryContext(ctx, selectCompetition+` ORDER BY c.ends_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Competition{}
	for rows.Next() {
		c, err := scanCompetition(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// BySlug mengambil kompetisi. Soal hanya ikut dimuat kalau kompetisi sudah
// dimulai (includeProblems), supaya soal tidak bocor sebelum waktunya.
func (r *Repo) BySlug(ctx context.Context, slug, userID string, includeProblems bool) (*Competition, error) {
	c, err := scanCompetition(r.DB.QueryRowContext(ctx, selectCompetition+` AND c.slug = $2`, userID, slug))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if c.Prizes, err = r.prizes(ctx, c.ID); err != nil {
		return nil, err
	}
	if includeProblems && c.State != StateUpcoming {
		if c.Problems, err = r.problems(ctx, c.ID, userID); err != nil {
			return nil, err
		}
	}
	return &c, nil
}

func (r *Repo) problems(ctx context.Context, competitionID int, userID string) ([]Problem, error) {
	rows, err := r.DB.QueryContext(ctx, `
		SELECT p.id, p.exercise_id, p.label, p.points, p.constraints, e.title, e.description,
		       e.input_format, e.output_format, e.starter_code,
		       COALESCE(bool_or(s.status = 'accepted'), false), COUNT(s.id)
		FROM competition_problems p
		JOIN exercises e ON e.id = p.exercise_id
		LEFT JOIN competition_submissions s ON s.problem_id = p.id AND s.profile_id = $2
		WHERE p.competition_id = $1
		GROUP BY p.id, e.id
		ORDER BY p.position, p.label`, competitionID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Problem{}
	var ids []int64
	for rows.Next() {
		var p Problem
		if err := rows.Scan(&p.ID, &p.ExerciseID, &p.Label, &p.Points, pq.Array(&p.Constraints), &p.Title,
			&p.Description, &p.InputFormat, &p.OutputFormat, &p.StarterCode, &p.Solved, &p.Attempts); err != nil {
			return nil, err
		}
		if p.Constraints == nil {
			p.Constraints = []string{}
		}
		p.Samples = []learning.SampleTest{}
		out = append(out, p)
		ids = append(ids, int64(p.ExerciseID))
	}
	if err := rows.Err(); err != nil || len(out) == 0 {
		return out, err
	}

	// Satu query untuk semua contoh (bukan satu query per soal).
	srows, err := r.DB.QueryContext(ctx, `
		SELECT exercise_id, replace(input, chr(13), ''), replace(expected_output, chr(13), ''), match_mode FROM test_cases
		WHERE exercise_id = ANY($1) AND NOT is_hidden
		ORDER BY exercise_id, position`, pq.Array(ids))
	if err != nil {
		return nil, err
	}
	defer srows.Close()

	byExercise := map[int][]learning.SampleTest{}
	for srows.Next() {
		var exID int
		var s learning.SampleTest
		var mode string
		if err := srows.Scan(&exID, &s.Input, &s.Expected, &mode); err != nil {
			return nil, err
		}
		if mode == learning.ModeFunction {
			s.Mode = mode
		}
		byExercise[exID] = append(byExercise[exID], s)
	}
	for i := range out {
		if s := byExercise[out[i].ExerciseID]; s != nil {
			out[i].Samples = s
		}
	}
	return out, srows.Err()
}

// ProblemByLabel mencari soal berdasarkan label di dalam satu kompetisi.
func (r *Repo) ProblemByLabel(ctx context.Context, competitionID int, label string) (*Problem, error) {
	var p Problem
	err := r.DB.QueryRowContext(ctx, `
		SELECT id, exercise_id, label, points FROM competition_problems
		WHERE competition_id = $1 AND label = $2`, competitionID, label,
	).Scan(&p.ID, &p.ExerciseID, &p.Label, &p.Points)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNoProblem
	}
	return &p, err
}

func (r *Repo) Join(ctx context.Context, competitionID int, userID string) error {
	_, err := r.DB.ExecContext(ctx, `
		INSERT INTO competition_participants (competition_id, profile_id) VALUES ($1, $2)
		ON CONFLICT DO NOTHING`, competitionID, userID)
	return err
}

// SaveSubmission menyimpan submission; peserta yang submit otomatis terdaftar.
func (r *Repo) SaveSubmission(ctx context.Context, userID string, c *Competition, problemID int, code string, res *learning.SubmitResult) error {
	if err := r.Join(ctx, c.ID, userID); err != nil {
		return err
	}
	return r.DB.QueryRowContext(ctx, `
		INSERT INTO competition_submissions (problem_id, profile_id, code, status, passed, total)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		problemID, userID, code, res.Status, res.Passed, res.Total).Scan(&res.SubmissionID)
}

package learning

import (
	"context"
	"database/sql"
	"errors"

	"github.com/lib/pq"
)

var (
	ErrNotFound = errors.New("not found")
	ErrNoHints  = errors.New("no hints")
)

type Repo struct{ DB *sql.DB }

// BySlug mengambil satu tantangan publik + contoh test (yang tidak hidden) + progres user.
func (r *Repo) BySlug(ctx context.Context, slug, userID string) (*Exercise, error) {
	var e Exercise
	err := r.DB.QueryRowContext(ctx, `
		SELECT id, slug, title, story, description, difficulty, xp, penalty_percent, estimated_minutes,
		       starter_code, input_format, output_format, required_patterns, forbidden_patterns,
		       feedback_correct, feedback_wrong
		FROM exercises WHERE slug = $1 AND is_public`, slug,
	).Scan(&e.ID, &e.Slug, &e.Title, &e.Story, &e.Description, &e.Difficulty, &e.XP, &e.PenaltyPercent,
		&e.EstimatedMinutes, &e.StarterCode, &e.InputFormat, &e.OutputFormat,
		pq.Array(&e.Rules.Required), pq.Array(&e.Rules.Forbidden), &e.FeedbackCorrect, &e.FeedbackWrong)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if e.Rules.Required == nil {
		e.Rules.Required = []string{}
	}
	if e.Rules.Forbidden == nil {
		e.Rules.Forbidden = []string{}
	}
	// Satu query untuk contoh + jumlah semua test (pos di jalur ekspedisi halaman editor).
	tests, err := r.TestCases(ctx, e.ID)
	if err != nil {
		return nil, err
	}
	e.Samples, e.TestTotal = samplesOf(tests), len(tests)
	if e.Progress, err = r.progress(ctx, userID, e.ID); err != nil {
		return nil, err
	}
	return &e, nil
}

// samplesOf = test yang tidak hidden, untuk ditampilkan sebagai contoh.
func samplesOf(tests []TestCase) []SampleTest {
	out := []SampleTest{}
	for _, t := range tests {
		if t.Hidden {
			continue
		}
		s := SampleTest{Input: t.Input, Expected: t.Expected}
		if t.Mode == ModeFunction {
			s.Mode = ModeFunction
		}
		if t.Mode == ModeRegex {
			s.Expected, s.Description = "", t.Description
		}
		out = append(out, s)
	}
	return out
}

// TestCases mengambil SEMUA test (termasuk hidden) untuk keperluan penilaian.
// Karakter CR (\r) dibuang: seed yang dijalankan dari file berakhiran baris Windows
// (CRLF) menyimpan "\r\n", padahal program peserta di server Linux mencetak "\n",
// dan input() akan ikut membawa "\r" ke dalam teks.
func (r *Repo) TestCases(ctx context.Context, exerciseID int) ([]TestCase, error) {
	rows, err := r.DB.QueryContext(ctx, `
		SELECT replace(input, chr(13), ''), replace(expected_output, chr(13), ''),
		       is_hidden, match_mode, description
		FROM test_cases
		WHERE exercise_id = $1 ORDER BY position`, exerciseID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []TestCase
	for rows.Next() {
		var t TestCase
		if err := rows.Scan(&t.Input, &t.Expected, &t.Hidden, &t.Mode, &t.Description); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

func (r *Repo) progress(ctx context.Context, userID string, exerciseID int) (Progress, error) {
	var p Progress
	err := r.DB.QueryRowContext(ctx, `
		SELECT wrong_count, solved_at IS NOT NULL, points_awarded
		FROM exercise_progress WHERE profile_id = $1 AND exercise_id = $2`, userID, exerciseID,
	).Scan(&p.WrongCount, &p.Solved, &p.PointsAwarded)
	if errors.Is(err, sql.ErrNoRows) {
		return p, nil
	}
	p.SolutionUnlocked = p.Solved || p.WrongCount > 0
	return p, err
}

// MarkShown mencatat kapan soal pertama kali dibuka (timer badge Speedrunner).
// Membuka ulang tidak mereset waktu.
func (r *Repo) MarkShown(ctx context.Context, userID string, exerciseID int) error {
	_, err := r.DB.ExecContext(ctx, `
		INSERT INTO exercise_progress (profile_id, exercise_id) VALUES ($1, $2)
		ON CONFLICT (profile_id, exercise_id) DO NOTHING`, userID, exerciseID)
	return err
}

// Outcome = akibat sebuah submission pada progres user.
type Outcome struct {
	Progress    Progress
	FirstTry    bool // benar di submit pertama
	NewlySolved bool // submission ini yang menyelesaikan tantangan
}

// RecordSubmission menyimpan submission dan memperbarui exercise_progress dalam satu transaksi.
// Setelah tantangan selesai, submission berikutnya tetap disimpan tetapi tidak mengubah
// progres (poin hanya diberikan sekali, dan tidak ada WA baru).
func (r *Repo) RecordSubmission(ctx context.Context, userID string, ex *Exercise, code string, res *SubmitResult) (Outcome, error) {
	var out Outcome
	tx, err := r.DB.BeginTx(ctx, nil)
	if err != nil {
		return out, err
	}
	defer tx.Rollback()

	if err := tx.QueryRowContext(ctx, `
		INSERT INTO submissions (profile_id, exercise_id, code, status, passed, total)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		userID, ex.ID, code, res.Status, res.Passed, res.Total).Scan(&res.SubmissionID); err != nil {
		return out, err
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO exercise_progress (profile_id, exercise_id) VALUES ($1, $2)
		ON CONFLICT (profile_id, exercise_id) DO NOTHING`, userID, ex.ID); err != nil {
		return out, err
	}

	p := &out.Progress
	if err := tx.QueryRowContext(ctx, `
		SELECT wrong_count, solved_at IS NOT NULL, points_awarded
		FROM exercise_progress WHERE profile_id = $1 AND exercise_id = $2 FOR UPDATE`, userID, ex.ID,
	).Scan(&p.WrongCount, &p.Solved, &p.PointsAwarded); err != nil {
		return out, err
	}

	if !p.Solved {
		accepted := res.Status == StatusAccepted
		if accepted {
			out.FirstTry = p.WrongCount == 0
			out.NewlySolved = true
			p.Solved = true
			p.PointsAwarded = PointsFor(ex.XP, ex.PenaltyPercent, p.WrongCount)
		} else {
			p.WrongCount++
		}
		if _, err := tx.ExecContext(ctx, `
			UPDATE exercise_progress SET
			    first_submit_at = COALESCE(first_submit_at, now()),
			    first_submit_ok = COALESCE(first_submit_ok, $3),
			    wrong_count     = $4,
			    solved_at       = CASE WHEN $5 THEN now() ELSE solved_at END,
			    points_awarded  = $6
			WHERE profile_id = $1 AND exercise_id = $2`,
			userID, ex.ID, accepted, p.WrongCount, accepted, p.PointsAwarded); err != nil {
			return out, err
		}
	}
	p.SolutionUnlocked = p.Solved || p.WrongCount > 0
	return out, tx.Commit()
}

// Solution mengambil isi pembahasan. Pemanggil wajib memastikan progres user
// mengizinkan (SolutionUnlocked).
func (r *Repo) Solution(ctx context.Context, ex *Exercise) (*Solution, error) {
	s := &Solution{Slug: ex.Slug, Title: ex.Title, Feedback: ex.FeedbackCorrect, Reason: ex.FeedbackWrong}
	if err := r.DB.QueryRowContext(ctx, `SELECT solution_code FROM exercises WHERE id = $1`, ex.ID).Scan(&s.Code); err != nil {
		return nil, err
	}
	tests, err := r.TestCases(ctx, ex.ID)
	if err != nil {
		return nil, err
	}
	s.Tests = make([]SolutionTest, 0, len(tests))
	for i, t := range tests {
		st := SolutionTest{Index: i + 1, Hidden: t.Hidden, Description: t.Description}
		if t.Mode == ModeFunction {
			st.Mode = ModeFunction
		}
		if !t.Hidden {
			st.Input = t.Input
			if t.Mode != ModeRegex {
				st.Expected = t.Expected
			}
		}
		s.Tests = append(s.Tests, st)
	}
	return s, nil
}

// HintState mengembalikan jumlah hint, dan isi hint yang sudah dibuka user.
func (r *Repo) HintState(ctx context.Context, userID string, exerciseID int) (HintState, error) {
	hs := HintState{Items: []Hint{}}
	if err := r.DB.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM exercise_hints WHERE exercise_id = $1`, exerciseID).Scan(&hs.Total); err != nil {
		return hs, err
	}
	rows, err := r.DB.QueryContext(ctx, `
		SELECT h.position, h.content FROM exercise_hints h
		WHERE h.exercise_id = $1
		  AND h.position <= COALESCE((SELECT u.revealed FROM hint_usage u
		                              WHERE u.profile_id = $2 AND u.exercise_id = $1), 0)
		ORDER BY h.position`, exerciseID, userID)
	if err != nil {
		return hs, err
	}
	defer rows.Close()
	for rows.Next() {
		var h Hint
		if err := rows.Scan(&h.Position, &h.Content); err != nil {
			return hs, err
		}
		hs.Items = append(hs.Items, h)
	}
	hs.Revealed = len(hs.Items)
	return hs, rows.Err()
}

// RevealNextHint membuka satu hint lagi (maksimal sebanyak hint yang ada).
func (r *Repo) RevealNextHint(ctx context.Context, userID string, exerciseID int) error {
	var total int
	if err := r.DB.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM exercise_hints WHERE exercise_id = $1`, exerciseID).Scan(&total); err != nil {
		return err
	}
	if total == 0 {
		return ErrNoHints
	}
	_, err := r.DB.ExecContext(ctx, `
		INSERT INTO hint_usage (profile_id, exercise_id, revealed) VALUES ($1, $2, 1)
		ON CONFLICT (profile_id, exercise_id)
		DO UPDATE SET revealed = LEAST(hint_usage.revealed + 1, $3::int)`, userID, exerciseID, total)
	return err
}

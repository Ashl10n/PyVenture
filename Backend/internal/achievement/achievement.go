// Package achievement: pemberian badge dan leaderboard global.
package achievement

import (
	"context"
	"database/sql"
	"net/http"
	"time"

	"pyventure/internal/auth"
	"pyventure/internal/httpx"
)

type Service struct{ DB *sql.DB }

// Award memeriksa semua syarat badge (dokumen SISTEM BADGE DAN NILAI) dan memberi
// badge yang baru terpenuhi. Idempotent; mengembalikan nama badge yang BARU didapat.
//
//   - Badge modul: kuis modul lulus + semua tantangan modul Success.
//   - Speedrunner: tantangan Easy, submit pertama benar < 3 menit sejak soal dibuka.
//   - Flawless Victory: tantangan Hard, submit pertama benar.
//   - Bookworm: kuis seluruh modul lulus.
//   - Perfectionist: seluruh modul selesai dengan 0 WA (tantangan + jawaban kuis salah).
//   - All Complete: seluruh badge modul didapat (= seluruh modul selesai).
func (s *Service) Award(ctx context.Context, userID string) ([]string, error) {
	rows, err := s.DB.QueryContext(ctx, `
		WITH modul AS (
			SELECT st.id,
			       EXISTS (SELECT 1 FROM quiz_attempts a
			               WHERE a.profile_id = $1 AND a.stage_id = st.id AND a.passed) AS quiz_ok,
			       (SELECT COUNT(*) FROM exercises e WHERE e.stage_id = st.id AND e.is_public) AS ex_total,
			       (SELECT COUNT(*) FROM exercises e
			        JOIN exercise_progress p ON p.exercise_id = e.id AND p.profile_id = $1
			        WHERE e.stage_id = st.id AND e.is_public AND p.solved_at IS NOT NULL) AS ex_done
			FROM stages st WHERE st.module_number IS NOT NULL
		),
		modul_done AS (
			SELECT id, quiz_ok AND ex_total > 0 AND ex_done = ex_total AS done, quiz_ok FROM modul
		),
		all_done AS (
			SELECT COUNT(*) > 0 AND bool_and(done) AS ok, COUNT(*) > 0 AND bool_and(quiz_ok) AS quizzes
			FROM modul_done
		),
		first_try AS (
			SELECT e.difficulty, p.first_submit_at - p.first_shown_at AS took
			FROM exercise_progress p JOIN exercises e ON e.id = p.exercise_id
			WHERE p.profile_id = $1 AND e.stage_id IS NOT NULL AND e.is_public AND p.first_submit_ok
		),
		earned AS (
			SELECT b.code FROM badges b JOIN modul_done m ON m.id = b.stage_id
			WHERE b.category = 'module' AND m.done
			UNION ALL
			SELECT 'speedrunner' WHERE EXISTS (
				SELECT 1 FROM first_try WHERE difficulty = 'beginner' AND took < interval '3 minutes')
			UNION ALL
			SELECT 'flawless_victory' WHERE EXISTS (SELECT 1 FROM first_try WHERE difficulty = 'advanced')
			UNION ALL
			SELECT 'bookworm' WHERE (SELECT quizzes FROM all_done)
			UNION ALL
			SELECT 'all_complete' WHERE (SELECT ok FROM all_done)
			UNION ALL
			SELECT 'perfectionist' WHERE (SELECT ok FROM all_done)
			  AND NOT EXISTS (SELECT 1 FROM exercise_progress p JOIN exercises e ON e.id = p.exercise_id
			                  WHERE p.profile_id = $1 AND e.stage_id IS NOT NULL AND p.wrong_count > 0)
			  AND NOT EXISTS (SELECT 1 FROM quiz_attempt_answers x JOIN quiz_attempts a ON a.id = x.attempt_id
			                  WHERE a.profile_id = $1 AND x.is_correct = false)
		),
		ins AS (
			INSERT INTO user_badges (profile_id, badge_id)
			SELECT $1, b.id FROM badges b JOIN earned e ON e.code = b.code
			ON CONFLICT (profile_id, badge_id) DO NOTHING
			RETURNING badge_id
		)
		SELECT b.name FROM ins JOIN badges b ON b.id = ins.badge_id ORDER BY b.position`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	names := []string{}
	for rows.Next() {
		var n string
		if err := rows.Scan(&n); err != nil {
			return nil, err
		}
		names = append(names, n)
	}
	return names, rows.Err()
}

// Entry = satu baris leaderboard global.
type Entry struct {
	Rank     int        `json:"rank"`
	Username string     `json:"username"`
	XP       int        `json:"xp"`
	Score    int        `json:"score"` // XP x 10
	Badges   int        `json:"badges"`
	LastAt   *time.Time `json:"last_activity"`
	IsMe     bool       `json:"is_me"`
}

// Leaderboard (evergreen): skor = XP x 10, seri -> badge lebih banyak, lalu yang
// aktivitas terakhirnya lebih awal. Mengembalikan top N + posisi user sendiri.
func (s *Service) Leaderboard(ctx context.Context, userID string, limit int) (top []Entry, me *Entry, err error) {
	rows, err := s.DB.QueryContext(ctx, `
		WITH ranked AS (
			SELECT profile_id, username, xp, xp * 10 AS score, badges, last_activity,
			       RANK() OVER (ORDER BY xp DESC, badges DESC, last_activity ASC NULLS LAST) AS rank
			FROM user_scores
			WHERE xp > 0 OR profile_id = $1
		)
		SELECT rank, username, xp, score, badges, last_activity, profile_id = $1
		FROM ranked
		WHERE rank <= $2 OR profile_id = $1
		ORDER BY rank, username`, userID, limit)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()

	top = []Entry{}
	for rows.Next() {
		var e Entry
		if err := rows.Scan(&e.Rank, &e.Username, &e.XP, &e.Score, &e.Badges, &e.LastAt, &e.IsMe); err != nil {
			return nil, nil, err
		}
		if e.IsMe {
			me = &e
		}
		if e.Rank <= limit && len(top) < limit {
			top = append(top, e)
		}
	}
	return top, me, rows.Err()
}

func (s *Service) Routes(mux *http.ServeMux, protect func(http.Handler) http.Handler) {
	mux.Handle("GET /api/leaderboard", protect(http.HandlerFunc(s.leaderboard)))
}

func (s *Service) leaderboard(w http.ResponseWriter, r *http.Request) {
	top, me, err := s.Leaderboard(r.Context(), auth.UserID(r.Context()), 10)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil leaderboard")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"entries": top, "me": me})
}

package competition

import (
	"context"
	"time"
)

// freezeAt = mulai kapan papan peringkat dibekukan (freeze_minutes terakhir).
func freezeAt(endsAt time.Time, freezeMinutes int) time.Time {
	return endsAt.Add(-time.Duration(freezeMinutes) * time.Minute)
}

// freezeMinutesFor: papan dibekukan 1 jam terakhir; untuk kompetisi singkat
// (< 2 jam) cukup separuh durasinya supaya peringkat sempat bergerak.
func freezeMinutesFor(durationMinutes int) int {
	return min(60, durationMinutes/2)
}

// cutoffAt menentukan submission mana yang dihitung di papan peringkat:
//   - berjalan & belum masuk masa freeze -> semua (nil);
//   - berjalan & sudah masuk masa freeze -> hanya sebelum freezeAt (papan "dibekukan");
//   - selesai -> semua (hasil akhir yang asli).
func cutoffAt(state string, now, freeze time.Time) (cutoff *time.Time, frozen bool) {
	if state == StateRunning && !now.Before(freeze) {
		return &freeze, true
	}
	return nil, false
}

// rankedCTE: semua peserta + skornya ($1 = kompetisi, $2 = cutoff atau NULL).
// Skor = jumlah poin soal yang accepted (maks sekali per soal, salah = 0).
// Seri -> yang menyelesaikan lebih cepat di atas; 0 poin di paling bawah.
const rankedCTE = `
	WITH first_ac AS (
		SELECT cs.profile_id, cp.id AS problem_id, cp.points, MIN(cs.created_at) AS solved_at
		FROM competition_submissions cs
		JOIN competition_problems cp ON cp.id = cs.problem_id
		WHERE cp.competition_id = $1 AND cs.status = 'accepted'
		  AND ($2::timestamptz IS NULL OR cs.created_at < $2::timestamptz)
		GROUP BY cs.profile_id, cp.id, cp.points
	), agg AS (
		SELECT x.profile_id, COALESCE(SUM(f.points), 0)::INT AS score, MAX(f.solved_at) AS finished_at
		FROM competition_participants x
		LEFT JOIN first_ac f ON f.profile_id = x.profile_id
		WHERE x.competition_id = $1
		GROUP BY x.profile_id
	), ranked AS (
		SELECT agg.*, RANK() OVER (ORDER BY score DESC, finished_at ASC NULLS LAST)::INT AS rank
		FROM agg
	)`

// Leaderboard mengembalikan top N + baris user sendiri, dengan aturan freeze.
func (r *Repo) Leaderboard(ctx context.Context, c *Competition, userID string, limit int) (top []LeaderboardEntry, me *LeaderboardEntry, frozen bool, err error) {
	cutoff, frozen := cutoffAt(c.State, c.now, c.FreezeAt)
	final := c.State == StateFinished

	rows, err := r.DB.QueryContext(ctx, rankedCTE+`
		SELECT r.rank, pr.username, r.score, r.profile_id = $3,
		       CASE WHEN $5::bool AND r.score > 0 THEN COALESCE(
		           (SELECT p.xp FROM competition_prizes p
		            WHERE p.competition_id = $1 AND r.rank BETWEEN p.rank_from AND p.rank_to
		            ORDER BY p.rank_from LIMIT 1), 0) ELSE 0 END
		FROM ranked r
		JOIN profiles pr ON pr.id = r.profile_id
		WHERE r.rank <= $4 OR r.profile_id = $3
		ORDER BY r.rank, pr.username`, c.ID, cutoff, userID, limit, final)
	if err != nil {
		return nil, nil, frozen, err
	}
	defer rows.Close()

	top = []LeaderboardEntry{}
	for rows.Next() {
		var e LeaderboardEntry
		if err := rows.Scan(&e.Rank, &e.Username, &e.Score, &e.IsMe, &e.PrizeXP); err != nil {
			return nil, nil, frozen, err
		}
		if e.IsMe {
			me = &e
		}
		if e.Rank <= limit && len(top) < limit {
			top = append(top, e)
		}
	}
	return top, me, frozen, rows.Err()
}

// AwardPrizes memberi XP hadiah ke peringkat yang berhak setelah kompetisi selesai.
// Idempoten: tiap peserta hanya sekali per kompetisi. Peserta 0 poin tidak dapat hadiah.
func (r *Repo) AwardPrizes(ctx context.Context, c *Competition) error {
	if c.State != StateFinished {
		return nil
	}
	_, err := r.DB.ExecContext(ctx, rankedCTE+`
		INSERT INTO competition_prize_awards (competition_id, profile_id, rank, xp)
		SELECT $1, r.profile_id, r.rank, p.xp
		FROM ranked r
		JOIN competition_prizes p ON p.competition_id = $1 AND r.rank BETWEEN p.rank_from AND p.rank_to
		WHERE r.score > 0 AND p.xp > 0
		ON CONFLICT (competition_id, profile_id) DO NOTHING`, c.ID, nil)
	return err
}

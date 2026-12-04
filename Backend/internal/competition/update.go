package competition

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"time"

	"github.com/lib/pq"

	"pyventure/internal/learning"
)

// Aturan edit & hapus (hanya admin pembuat kompetisi):
//
//	Belum mulai   : semua boleh diubah (detail, jadwal, soal, hadiah); boleh dihapus permanen.
//	Berjalan      : hanya detail (judul, subjudul, deskripsi, aturan, akses) dan
//	                memperpanjang waktu selesai; soal, poin & hadiah dikunci supaya skor adil.
//	Selesai/batal : dikunci (riwayat & hadiah XP yang sudah dibagikan tidak boleh berubah).
//
// Hapus: tanpa submission -> dihapus permanen; sudah ada submission -> dibatalkan.
var (
	ErrNotOwner = errors.New("hanya pembuat kompetisi yang bisa mengelolanya")
	ErrLocked   = errors.New("kompetisi yang sudah selesai atau dibatalkan tidak bisa diubah")
	ErrStarted  = errors.New("kompetisi sudah dimulai; muat ulang halaman lalu coba lagi")
)

// EditData = isi form edit (bentuknya sama dengan NewCompetition). Soal buatan
// sendiri dikirim sebagai soal bank (slug), karena sudah tersimpan di bank "Buatanmu".
type EditData struct {
	Slug            string        `json:"slug"`
	State           string        `json:"state"`
	Title           string        `json:"title"`
	Subtitle        string        `json:"subtitle"`
	Description     string        `json:"description"`
	Rules           []string      `json:"rules"`
	Access          string        `json:"access"`
	StartsAt        time.Time     `json:"starts_at"`
	EndsAt          time.Time     `json:"ends_at"`
	DurationMinutes int           `json:"duration_minutes"`
	Problems        []EditProblem `json:"problems"`
	Prizes          []NewPrize    `json:"prizes"`
	Submissions     int           `json:"submissions"` // >0: hapus = batalkan
}

type EditProblem struct {
	ExerciseSlug string `json:"exercise_slug"`
	Title        string `json:"title"`
	Source       string `json:"source"`
	Mode         string `json:"mode"`
	Points       int    `json:"points"`
}

// owned mengambil kompetisi milik userID (tanpa filter akses). ErrNotOwner bila bukan miliknya.
func (r *Repo) owned(ctx context.Context, slug, userID string) (*Competition, error) {
	c, err := r.BySlug(ctx, slug, userID, false)
	if err != nil {
		return nil, err
	}
	if !c.IsOwner {
		return nil, ErrNotOwner
	}
	return c, nil
}

func (r *Repo) submissionCount(ctx context.Context, competitionID int) (int, error) {
	var n int
	err := r.DB.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM competition_submissions s
		JOIN competition_problems p ON p.id = s.problem_id
		WHERE p.competition_id = $1`, competitionID).Scan(&n)
	return n, err
}

// EditData mengisi form edit untuk pembuat kompetisi.
func (r *Repo) EditData(ctx context.Context, slug, userID string) (*EditData, error) {
	c, err := r.owned(ctx, slug, userID)
	if err != nil {
		return nil, err
	}
	d := &EditData{
		Slug: c.Slug, State: c.State, Title: c.Title, Subtitle: c.Subtitle, Description: c.Description,
		Rules: c.Rules, Access: c.Access, StartsAt: c.StartsAt, EndsAt: c.EndsAt,
		DurationMinutes: int(c.EndsAt.Sub(c.StartsAt).Round(time.Minute) / time.Minute),
		Problems:        []EditProblem{}, Prizes: []NewPrize{},
	}
	for _, p := range c.Prizes {
		d.Prizes = append(d.Prizes, NewPrize{XP: p.XP, Note: p.Note})
	}
	if d.Submissions, err = r.submissionCount(ctx, c.ID); err != nil {
		return nil, err
	}

	rows, err := r.DB.QueryContext(ctx, `
		SELECT e.slug, e.title,
		       CASE WHEN e.created_by IS NOT NULL THEN 'Buatanmu'
		            WHEN s.module_number IS NOT NULL THEN 'Modul ' || s.module_number
		            WHEN e.stage_id IS NOT NULL THEN 'Modul'
		            ELSE 'Kompetisi' END,
		       CASE WHEN EXISTS (SELECT 1 FROM test_cases t WHERE t.exercise_id = e.id AND t.match_mode = 'function')
		            THEN 'function' ELSE 'output' END,
		       p.points
		FROM competition_problems p
		JOIN exercises e ON e.id = p.exercise_id
		LEFT JOIN stages s ON s.id = e.stage_id
		WHERE p.competition_id = $1
		ORDER BY p.position, p.label`, c.ID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var p EditProblem
		if err := rows.Scan(&p.ExerciseSlug, &p.Title, &p.Source, &p.Mode, &p.Points); err != nil {
			return nil, err
		}
		d.Problems = append(d.Problems, p)
	}
	return d, rows.Err()
}

// Update menyimpan perubahan sesuai status kompetisi (lihat aturan di atas).
func (r *Repo) Update(ctx context.Context, judge *learning.Judge, slug, userID string, in NewCompetition) error {
	c, err := r.owned(ctx, slug, userID)
	if err != nil {
		return err
	}
	switch c.State {
	case StateUpcoming:
		return r.updateUpcoming(ctx, judge, c, userID, in)
	case StateRunning:
		return r.updateRunning(ctx, c, in)
	default:
		return ErrLocked
	}
}

func (r *Repo) updateUpcoming(ctx context.Context, judge *learning.Judge, c *Competition, userID string, in NewCompetition) error {
	in.normalize()
	start, err := in.validate(time.Now())
	if err != nil {
		return err
	}
	evalCtx, cancel := context.WithTimeout(ctx, 50*time.Second)
	defer cancel()
	expected, err := customExpected(evalCtx, judge, in.Problems)
	if err != nil {
		return err
	}

	tx, err := r.DB.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	exerciseIDs, err := resolveBank(ctx, tx, userID, in.Problems)
	if err != nil {
		return err
	}

	freezeMin := freezeMinutesFor(in.DurationMinutes)
	// Syarat "starts_at > now()" mencegah balapan: kalau kompetisi keburu dimulai, batal.
	res, err := tx.ExecContext(ctx, `
		UPDATE competitions SET
			title = $2, subtitle = $3, description = $4, access = $5, rules = $6,
			scoring_rules = $7, reward_note = $8, freeze_minutes = $9,
			starts_at = COALESCE($10::timestamptz, now()),
			ends_at = COALESCE($10::timestamptz, now()) + make_interval(mins => $11),
			updated_at = now()
		WHERE id = $1 AND starts_at > now() AND cancelled_at IS NULL`,
		c.ID, in.Title, in.Subtitle, in.Description, in.Access, pq.Array(nonNil(in.Rules)),
		pq.Array(defaultScoringRules(freezeMin)), rewardNote(in.Prizes), freezeMin, start, in.DurationMinutes)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrStarted
	}

	// Belum mulai = belum ada submission, jadi soal & hadiah aman diganti seluruhnya.
	if _, err := tx.ExecContext(ctx, `DELETE FROM competition_problems WHERE competition_id = $1`, c.ID); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM competition_prizes WHERE competition_id = $1`, c.ID); err != nil {
		return err
	}
	if err := insertProblemsAndPrizes(ctx, tx, c.ID, userID, in, exerciseIDs, expected); err != nil {
		return err
	}
	return tx.Commit()
}

func (r *Repo) updateRunning(ctx context.Context, c *Competition, in NewCompetition) error {
	in.normalize()
	if err := in.validateInfo(); err != nil {
		return err
	}
	newEnd := c.StartsAt.Add(time.Duration(in.DurationMinutes) * time.Minute)
	if newEnd.Before(c.EndsAt) {
		return invalid("saat kompetisi berjalan, durasi hanya boleh diperpanjang (minimal %d menit)",
			int(c.EndsAt.Sub(c.StartsAt)/time.Minute))
	}
	freezeMin := freezeMinutesFor(in.DurationMinutes)
	res, err := r.DB.ExecContext(ctx, `
		UPDATE competitions SET
			title = $2, subtitle = $3, description = $4, access = $5, rules = $6,
			ends_at = starts_at + make_interval(mins => $7),
			freeze_minutes = $8, scoring_rules = $9, updated_at = now()
		WHERE id = $1 AND now() < ends_at AND cancelled_at IS NULL`,
		c.ID, in.Title, in.Subtitle, in.Description, in.Access, pq.Array(nonNil(in.Rules)),
		in.DurationMinutes, freezeMin, pq.Array(defaultScoringRules(freezeMin)))
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrLocked
	}
	return nil
}

// Delete menghapus permanen kompetisi tanpa submission, atau membatalkannya bila
// sudah ada submission. cancelled = true bila dibatalkan (bukan dihapus).
func (r *Repo) Delete(ctx context.Context, slug, userID string) (cancelled bool, err error) {
	c, err := r.owned(ctx, slug, userID)
	if err != nil {
		return false, err
	}
	if c.State == StateFinished || c.State == StateCancelled {
		return false, ErrLocked
	}
	tx, err := r.DB.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()

	// Kunci baris supaya tidak ada submission baru di antara cek & hapus.
	if _, err := tx.ExecContext(ctx, `SELECT 1 FROM competitions WHERE id = $1 FOR UPDATE`, c.ID); err != nil {
		return false, err
	}
	var subs int
	if err := tx.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM competition_submissions s
		JOIN competition_problems p ON p.id = s.problem_id
		WHERE p.competition_id = $1`, c.ID).Scan(&subs); err != nil {
		return false, err
	}
	if subs == 0 {
		_, err = tx.ExecContext(ctx, `DELETE FROM competitions WHERE id = $1`, c.ID)
	} else {
		cancelled = true
		_, err = tx.ExecContext(ctx, `
			UPDATE competitions SET cancelled_at = now(), updated_at = now()
			WHERE id = $1 AND now() < ends_at AND cancelled_at IS NULL`, c.ID)
	}
	if err != nil {
		return false, err
	}
	return cancelled, tx.Commit()
}

/* ---------- Bagian bersama Create & Update ---------- */

// resolveBank mengubah slug soal bank menjadi id exercise (0 untuk soal buatan sendiri)
// dan memastikan soal tersebut boleh dipakai user ini.
func resolveBank(ctx context.Context, tx *sql.Tx, userID string, problems []NewProblem) ([]int, error) {
	ids := make([]int, len(problems))
	for i, p := range problems {
		if p.Custom != nil {
			continue
		}
		err := tx.QueryRowContext(ctx, `SELECT e.id FROM exercises e WHERE e.slug = $2 AND `+bankFilter,
			userID, p.ExerciseSlug).Scan(&ids[i])
		if errors.Is(err, sql.ErrNoRows) {
			return nil, invalid("soal %q tidak ada di bank soal", p.ExerciseSlug)
		}
		if err != nil {
			return nil, err
		}
	}
	return ids, nil
}

// insertProblemsAndPrizes menyimpan soal (membuat soal buatan sendiri lebih dulu) dan hadiah.
func insertProblemsAndPrizes(ctx context.Context, tx *sql.Tx, compID int, userID string, in NewCompetition, exerciseIDs []int, expected [][]string) error {
	var err error
	for i, p := range in.Problems {
		if p.Custom != nil {
			if exerciseIDs[i], err = insertCustomProblem(ctx, tx, userID, p.Custom, expected[i]); err != nil {
				return err
			}
		}
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO competition_problems (competition_id, exercise_id, label, points, position)
			VALUES ($1, $2, $3, $4, $5)`, compID, exerciseIDs[i], strconv.Itoa(i+1), p.Points, i+1); err != nil {
			return err
		}
	}
	for i, p := range in.Prizes {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO competition_prizes (competition_id, rank_from, rank_to, reward, xp)
			VALUES ($1, $2, $2, $3, $4)`, compID, i+1, p.Note, p.XP); err != nil {
			return err
		}
	}
	return nil
}

func rewardNote(prizes []NewPrize) string {
	if len(prizes) == 0 {
		return ""
	}
	return "Juara 1: " + strconv.Itoa(prizes[0].XP) + " XP"
}

func nonNil(s []string) []string {
	if s == nil {
		return []string{}
	}
	return s
}

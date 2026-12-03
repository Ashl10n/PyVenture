package competition

import (
	"context"
	"crypto/rand"
	"database/sql"
	"errors"
	"fmt"
	"math/big"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/lib/pq"

	"pyventure/internal/learning"
)

// ---------- Input "Buat Kompetisi" ----------

type NewCompetition struct {
	Title           string       `json:"title"`
	Subtitle        string       `json:"subtitle"`
	Slug            string       `json:"slug"`
	Description     string       `json:"description"`
	Rules           []string     `json:"rules"`
	Access          string       `json:"access"`     // public | private (keduanya punya kode undangan)
	StartsAt        string       `json:"starts_at"`  // RFC3339; kosong = mulai sekarang
	DurationMinutes int          `json:"duration_minutes"`
	Problems        []NewProblem `json:"problems"`
	Prizes          []NewPrize   `json:"prizes"`
}

// NewProblem: pilih dari bank (ExerciseSlug) ATAU tulis sendiri (Custom).
type NewProblem struct {
	ExerciseSlug string         `json:"exercise_slug,omitempty"`
	Custom       *CustomProblem `json:"custom,omitempty"`
	Points       int            `json:"points"`
}

type CustomProblem struct {
	Title        string       `json:"title"`
	Description  string       `json:"description"`
	InputFormat  string       `json:"input_format"`
	OutputFormat string       `json:"output_format"`
	StarterCode  string       `json:"starter_code"`
	Difficulty   string       `json:"difficulty"` // beginner | intermediate | advanced
	Mode         string       `json:"mode"`       // output | function
	Solution     string       `json:"solution"`   // solusi referensi: dipakai menghitung output yang benar
	Tests        []CustomTest `json:"tests"`
}

// CustomTest: cukup input; output yang benar dihitung dari solusi referensi.
type CustomTest struct {
	Input  string `json:"input"`
	Hidden bool   `json:"hidden"`
}

type NewPrize struct {
	XP   int    `json:"xp"`
	Note string `json:"note"`
}

// Batasan supaya satu kompetisi tetap ringan untuk dinilai.
const (
	minDuration      = 15
	maxDuration      = 30 * 24 * 60
	maxProblems      = 10
	minPoints        = 100
	maxPoints        = 5000
	maxPrizes        = 10
	maxPrizeXP       = 10000
	maxRules         = 20
	maxTestsPerCust  = 10
	maxTestsAllCust  = 30
	maxStartAhead    = 90 * 24 * time.Hour
	startGracePeriod = 5 * time.Minute
)

// ValidationError = kesalahan isian (ditampilkan apa adanya ke user, status 400).
type ValidationError struct{ Msg string }

func (e *ValidationError) Error() string { return e.Msg }

func invalid(format string, a ...any) error { return &ValidationError{fmt.Sprintf(format, a...)} }

func runes(s string) int { return utf8.RuneCountInString(s) }

// normalize merapikan isian (trim, buang aturan kosong).
func (in *NewCompetition) normalize() {
	in.Title, in.Subtitle = strings.TrimSpace(in.Title), strings.TrimSpace(in.Subtitle)
	in.Description, in.StartsAt = strings.TrimSpace(in.Description), strings.TrimSpace(in.StartsAt)
	rules := in.Rules[:0]
	for _, r := range in.Rules {
		if r = strings.TrimSpace(r); r != "" {
			rules = append(rules, r)
		}
	}
	in.Rules = rules
	for i := range in.Prizes {
		in.Prizes[i].Note = strings.TrimSpace(in.Prizes[i].Note)
	}
	for _, p := range in.Problems {
		if c := p.Custom; c != nil {
			c.Title, c.Description = strings.TrimSpace(c.Title), strings.TrimSpace(c.Description)
			c.InputFormat, c.OutputFormat = strings.TrimSpace(c.InputFormat), strings.TrimSpace(c.OutputFormat)
			if c.Difficulty == "" {
				c.Difficulty = "intermediate"
			}
			for i := range c.Tests {
				if c.Mode == "function" {
					c.Tests[i].Input = strings.TrimSpace(c.Tests[i].Input)
				}
			}
		}
	}
}

// validate memeriksa semua isian kecuali hal yang butuh database (slug bank soal).
// now = jam sekarang; mengembalikan waktu mulai (nil = sekarang).
func (in *NewCompetition) validate(now time.Time) (*time.Time, error) {
	switch {
	case runes(in.Title) < 3 || runes(in.Title) > 120:
		return nil, invalid("judul harus 3-120 karakter")
	case runes(in.Subtitle) > 200:
		return nil, invalid("subjudul maksimal 200 karakter")
	case runes(in.Description) > 4000:
		return nil, invalid("deskripsi maksimal 4000 karakter")
	case in.Access != "public" && in.Access != "private":
		return nil, invalid("akses harus public atau private")
	case len(in.Rules) > maxRules:
		return nil, invalid("aturan maksimal %d baris", maxRules)
	case in.DurationMinutes < minDuration || in.DurationMinutes > maxDuration:
		return nil, invalid("durasi harus %d menit sampai 30 hari", minDuration)
	case len(in.Problems) == 0:
		return nil, invalid("tambahkan minimal 1 soal")
	case len(in.Problems) > maxProblems:
		return nil, invalid("maksimal %d soal", maxProblems)
	case len(in.Prizes) > maxPrizes:
		return nil, invalid("hadiah maksimal untuk %d peringkat", maxPrizes)
	}
	for _, r := range in.Rules {
		if runes(r) > 300 {
			return nil, invalid("satu aturan maksimal 300 karakter")
		}
	}

	var start *time.Time
	if in.StartsAt != "" {
		t, err := time.Parse(time.RFC3339, in.StartsAt)
		if err != nil {
			return nil, invalid("format waktu pembukaan tidak valid")
		}
		if t.Before(now.Add(-startGracePeriod)) {
			return nil, invalid("waktu pembukaan tidak boleh di masa lalu")
		}
		if t.After(now.Add(maxStartAhead)) {
			return nil, invalid("waktu pembukaan maksimal 90 hari dari sekarang")
		}
		if t.After(now) {
			start = &t
		}
	}

	if err := validatePrizes(in.Prizes); err != nil {
		return nil, err
	}

	seen := map[string]bool{}
	totalTests := 0
	for i, p := range in.Problems {
		n := i + 1
		if p.Points < minPoints || p.Points > maxPoints {
			return nil, invalid("poin soal %d harus %d-%d", n, minPoints, maxPoints)
		}
		switch {
		case p.Custom == nil && p.ExerciseSlug == "":
			return nil, invalid("soal %d belum dipilih", n)
		case p.Custom != nil && p.ExerciseSlug != "":
			return nil, invalid("soal %d: pilih dari bank ATAU tulis sendiri, bukan keduanya", n)
		case p.Custom == nil:
			if seen[p.ExerciseSlug] {
				return nil, invalid("soal %q dipilih lebih dari sekali", p.ExerciseSlug)
			}
			seen[p.ExerciseSlug] = true
			continue
		}
		if err := validateCustom(n, p.Custom); err != nil {
			return nil, err
		}
		totalTests += len(p.Custom.Tests)
	}
	if totalTests > maxTestsAllCust {
		return nil, invalid("total test soal buatan sendiri maksimal %d", maxTestsAllCust)
	}
	return start, nil
}

// validatePrizes: XP hadiah wajib terus berkurang per peringkat (Juara 1 > Juara 2 > ...).
func validatePrizes(prizes []NewPrize) error {
	for i, p := range prizes {
		switch {
		case p.XP <= 0 || p.XP > maxPrizeXP:
			return invalid("XP hadiah juara %d harus 1-%d", i+1, maxPrizeXP)
		case runes(p.Note) > 120:
			return invalid("catatan hadiah juara %d maksimal 120 karakter", i+1)
		case i > 0 && p.XP >= prizes[i-1].XP:
			return invalid("hadiah harus terus berkurang: juara %d (%d XP) harus lebih kecil dari juara %d (%d XP)",
				i+1, p.XP, i, prizes[i-1].XP)
		}
	}
	return nil
}

func validateCustom(n int, c *CustomProblem) error {
	hidden, sample := 0, 0
	for _, t := range c.Tests {
		if t.Hidden {
			hidden++
		} else {
			sample++
		}
	}
	switch {
	case runes(c.Title) < 3 || runes(c.Title) > 120:
		return invalid("judul soal %d harus 3-120 karakter", n)
	case runes(c.Description) < 10 || runes(c.Description) > 6000:
		return invalid("deskripsi soal %d harus 10-6000 karakter", n)
	case runes(c.InputFormat) > 1000 || runes(c.OutputFormat) > 1000:
		return invalid("format input/output soal %d maksimal 1000 karakter", n)
	case c.Mode != "output" && c.Mode != "function":
		return invalid("mode soal %d harus output atau function", n)
	case c.Difficulty != "beginner" && c.Difficulty != "intermediate" && c.Difficulty != "advanced":
		return invalid("tingkat kesulitan soal %d tidak valid", n)
	case strings.TrimSpace(c.Solution) == "":
		return invalid("soal %d butuh solusi referensi untuk menghitung output yang benar", n)
	case len(c.Solution) > learning.MaxCodeBytes || len(c.StarterCode) > learning.MaxCodeBytes:
		return invalid("kode soal %d terlalu panjang", n)
	case sample < 1 || hidden < 1:
		return invalid("soal %d butuh minimal 1 test contoh dan 1 test tersembunyi", n)
	case len(c.Tests) > maxTestsPerCust:
		return invalid("soal %d maksimal %d test", n, maxTestsPerCust)
	}
	for i, t := range c.Tests {
		if len(t.Input) > learning.MaxStdinBytes {
			return invalid("input test %d soal %d terlalu panjang", i+1, n)
		}
		if c.Mode == "function" && t.Input == "" {
			return invalid("test %d soal %d: isi pemanggilan fungsi, mis. luas(3, 4)", i+1, n)
		}
	}
	return nil
}

// ---------- Kode undangan ----------

// Tanpa karakter yang mirip (0/O, 1/I/L) supaya mudah diketik ulang.
const inviteAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

func newInviteCode() (string, error) {
	b := make([]byte, 8)
	for i := range b {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(inviteAlphabet))))
		if err != nil {
			return "", err
		}
		b[i] = inviteAlphabet[n.Int64()]
	}
	return string(b), nil
}

// NormalizeInviteCode: huruf besar, tanpa spasi/tanda hubung.
func NormalizeInviteCode(s string) string {
	return strings.ToUpper(strings.NewReplacer(" ", "", "-", "").Replace(strings.TrimSpace(s)))
}

// ---------- Bank soal ----------

type BankProblem struct {
	Slug       string `json:"slug"`
	Title      string `json:"title"`
	Difficulty string `json:"difficulty"`
	Source     string `json:"source"` // "Modul N" | "Kompetisi" | "Buatanmu"
	Mode       string `json:"mode"`   // output | function
	TestCount  int    `json:"test_count"`
}

// bankFilter: soal yang boleh dipakai user di kompetisinya (alias e, $1 = user).
// Tantangan modul, soal kompetisi resmi, dan soal buatannya sendiri.
const bankFilter = `
	((e.stage_id IS NOT NULL AND e.is_public)
	 OR (e.stage_id IS NULL AND e.created_by IS NULL)
	 OR e.created_by = $1)
	AND EXISTS (SELECT 1 FROM test_cases t WHERE t.exercise_id = e.id)`

func (r *Repo) Bank(ctx context.Context, userID string) ([]BankProblem, error) {
	rows, err := r.DB.QueryContext(ctx, `
		SELECT e.slug, e.title, e.difficulty,
		       CASE WHEN e.created_by IS NOT NULL THEN 'Buatanmu'
		            WHEN s.module_number IS NOT NULL THEN 'Modul ' || s.module_number
		            WHEN e.stage_id IS NOT NULL THEN 'Modul'
		            ELSE 'Kompetisi' END,
		       CASE WHEN EXISTS (SELECT 1 FROM test_cases t WHERE t.exercise_id = e.id AND t.match_mode = 'function')
		            THEN 'function' ELSE 'output' END,
		       (SELECT COUNT(*) FROM test_cases t WHERE t.exercise_id = e.id)
		FROM exercises e
		LEFT JOIN stages s ON s.id = e.stage_id
		WHERE `+bankFilter+`
		ORDER BY (e.created_by IS NULL), s.module_number NULLS LAST, e.order_index, e.id`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []BankProblem{}
	for rows.Next() {
		var b BankProblem
		if err := rows.Scan(&b.Slug, &b.Title, &b.Difficulty, &b.Source, &b.Mode, &b.TestCount); err != nil {
			return nil, err
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

// ---------- Membuat kompetisi ----------

var nonSlug = regexp.MustCompile(`[^a-z0-9]+`)

func slugify(s string) string {
	s = strings.Trim(nonSlug.ReplaceAllString(strings.ToLower(s), "-"), "-")
	if len(s) > 60 {
		s = strings.TrimRight(s[:60], "-")
	}
	return s
}

// defaultScoringRules = ketentuan penilaian yang tampil di ruang pengerjaan.
func defaultScoringRules(freezeMin int) []string {
	rules := []string{
		"Jawaban benar mendapat seluruh poin soal; jawaban salah 0 poin.",
		"Setiap soal hanya dinilai sekali (submit benar pertama).",
		"Peringkat: poin tertinggi di atas; bila sama, yang menyelesaikan lebih cepat di atas.",
	}
	if freezeMin > 0 {
		rules = append(rules, fmt.Sprintf(
			"Papan peringkat dibekukan %d menit terakhir; hasil akhir yang asli diumumkan setelah kompetisi selesai.", freezeMin))
	}
	return rules
}

// customExpected menjalankan solusi referensi untuk semua test soal buatan sendiri
// (paralel, dibatasi slot Judge) dan mengisi output yang benar.
func customExpected(ctx context.Context, judge *learning.Judge, problems []NewProblem) ([][]string, error) {
	out := make([][]string, len(problems))
	type job struct{ p, t int }
	var jobs []job
	for i, p := range problems {
		if p.Custom != nil {
			out[i] = make([]string, len(p.Custom.Tests))
			for j := range p.Custom.Tests {
				jobs = append(jobs, job{i, j})
			}
		}
	}

	errs := make([]error, len(jobs))
	var wg sync.WaitGroup
	for k, jb := range jobs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			c := problems[jb.p].Custom
			mode := learning.ModeExact
			if c.Mode == "function" {
				mode = learning.ModeFunction
			}
			out[jb.p][jb.t], errs[k] = judge.Evaluate(ctx, c.Solution, c.Tests[jb.t].Input, mode)
		}()
	}
	wg.Wait()

	for k, err := range errs {
		if err == nil {
			continue
		}
		var ref *learning.ErrReference
		if errors.As(err, &ref) {
			return nil, invalid("solusi referensi soal %d gagal di test %d: %s", jobs[k].p+1, jobs[k].t+1, ref.Reason)
		}
		return nil, err
	}
	return out, nil
}

// Create menyimpan kompetisi lengkap dalam satu transaksi dan mengembalikan slug-nya.
func (r *Repo) Create(ctx context.Context, judge *learning.Judge, userID string, in NewCompetition) (string, error) {
	in.normalize()
	start, err := in.validate(time.Now())
	if err != nil {
		return "", err
	}

	// Hitung output soal buatan sendiri dulu (lambat; di luar transaksi).
	evalCtx, cancel := context.WithTimeout(ctx, 50*time.Second)
	defer cancel()
	expected, err := customExpected(evalCtx, judge, in.Problems)
	if err != nil {
		return "", err
	}

	tx, err := r.DB.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()

	// Soal dari bank: pastikan boleh dipakai user ini.
	exerciseIDs := make([]int, len(in.Problems))
	for i, p := range in.Problems {
		if p.Custom != nil {
			continue
		}
		err := tx.QueryRowContext(ctx, `SELECT e.id FROM exercises e WHERE e.slug = $2 AND `+bankFilter,
			userID, p.ExerciseSlug).Scan(&exerciseIDs[i])
		if errors.Is(err, sql.ErrNoRows) {
			return "", invalid("soal %q tidak ada di bank soal", p.ExerciseSlug)
		}
		if err != nil {
			return "", err
		}
	}

	freezeMin := freezeMinutesFor(in.DurationMinutes)
	compID, slug, err := insertCompetition(ctx, tx, userID, in, start, freezeMin)
	if err != nil {
		return "", err
	}

	for i, p := range in.Problems {
		if p.Custom != nil {
			if exerciseIDs[i], err = insertCustomProblem(ctx, tx, userID, p.Custom, expected[i]); err != nil {
				return "", err
			}
		}
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO competition_problems (competition_id, exercise_id, label, points, position)
			VALUES ($1, $2, $3, $4, $5)`, compID, exerciseIDs[i], strconv.Itoa(i+1), p.Points, i+1); err != nil {
			return "", err
		}
	}

	for i, p := range in.Prizes {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO competition_prizes (competition_id, rank_from, rank_to, reward, xp)
			VALUES ($1, $2, $2, $3, $4)`, compID, i+1, p.Note, p.XP); err != nil {
			return "", err
		}
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO competition_participants (competition_id, profile_id) VALUES ($1, $2)
		ON CONFLICT DO NOTHING`, compID, userID); err != nil {
		return "", err
	}
	return slug, tx.Commit()
}

// insertCompetition mencoba slug base, base-2, base-3, ... dan kode undangan unik.
func insertCompetition(ctx context.Context, tx *sql.Tx, userID string, in NewCompetition, start *time.Time, freezeMin int) (int, string, error) {
	base := slugify(in.Slug)
	if base == "" {
		base = slugify(in.Title)
	}
	if base == "" {
		base = "kompetisi"
	}
	rules := in.Rules
	if rules == nil {
		rules = []string{}
	}
	note := ""
	if len(in.Prizes) > 0 {
		note = fmt.Sprintf("Juara 1: %d XP", in.Prizes[0].XP)
	}

	for n := 1; n <= 50; n++ {
		slug := base
		if n > 1 {
			slug += "-" + strconv.Itoa(n)
		}
		code, err := newInviteCode()
		if err != nil {
			return 0, "", err
		}
		var id int
		err = tx.QueryRowContext(ctx, `
			INSERT INTO competitions (slug, title, subtitle, description, created_as, created_by, access,
			                          rules, scoring_rules, reward_note, invite_code, freeze_minutes,
			                          starts_at, ends_at)
			SELECT $1, $2, $3, $4, COALESCE(NULLIF(p.username, ''), 'pyVenture'), $5, $6,
			       $7, $8, $9, $10, $11,
			       COALESCE($12::timestamptz, now()),
			       COALESCE($12::timestamptz, now()) + make_interval(mins => $13)
			FROM (SELECT (SELECT username FROM profiles WHERE id = $5) AS username) p
			ON CONFLICT DO NOTHING RETURNING id`,
			slug, in.Title, in.Subtitle, in.Description, userID, in.Access,
			pq.Array(rules), pq.Array(defaultScoringRules(freezeMin)), note, code, freezeMin,
			start, in.DurationMinutes).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			continue // slug (atau kode undangan) bentrok: coba lagi
		}
		if err != nil {
			return 0, "", err
		}
		return id, slug, nil
	}
	return 0, "", errors.New("slug kompetisi sudah terpakai")
}

func insertCustomProblem(ctx context.Context, tx *sql.Tx, userID string, c *CustomProblem, expected []string) (int, error) {
	code, err := newInviteCode() // dipakai sebagai akhiran slug acak
	if err != nil {
		return 0, err
	}
	slug := "kustom-" + strings.ToLower(code)
	if s := slugify(c.Title); s != "" {
		slug = "kustom-" + s + "-" + strings.ToLower(code)
	}
	var id int
	err = tx.QueryRowContext(ctx, `
		INSERT INTO exercises (slug, title, description, difficulty, starter_code, input_format, output_format,
		                       solution_code, is_public, stage_id, created_by)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false, NULL, $9) RETURNING id`,
		slug, c.Title, c.Description, c.Difficulty, c.StarterCode, c.InputFormat, c.OutputFormat,
		c.Solution, userID).Scan(&id)
	if err != nil {
		return 0, err
	}
	mode := learning.ModeExact
	if c.Mode == "function" {
		mode = learning.ModeFunction
	}
	for i, t := range c.Tests {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO test_cases (exercise_id, input, expected_output, is_hidden, position, match_mode)
			VALUES ($1, $2, $3, $4, $5, $6)`, id, t.Input, expected[i], t.Hidden, i+1, mode); err != nil {
			return 0, err
		}
	}
	return id, nil
}

// ---------- Ikut lewat kode undangan ----------

var ErrCompetitionOver = errors.New("kompetisi sudah berakhir")

// JoinByCode mendaftarkan user ke kompetisi (publik/private) lewat kode undangan.
func (r *Repo) JoinByCode(ctx context.Context, userID, code string) (string, error) {
	var id int
	var slug string
	var over, joined bool
	err := r.DB.QueryRowContext(ctx, `
		SELECT c.id, c.slug, now() >= c.ends_at,
		       EXISTS (SELECT 1 FROM competition_participants x WHERE x.competition_id = c.id AND x.profile_id = $2)
		FROM competitions c WHERE c.invite_code = $1`, NormalizeInviteCode(code), userID,
	).Scan(&id, &slug, &over, &joined)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	if err != nil {
		return "", err
	}
	if joined {
		return slug, nil
	}
	if over {
		return "", ErrCompetitionOver
	}
	return slug, r.Join(ctx, id, userID)
}

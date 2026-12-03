// Package learning: tantangan Python dengan penilaian otomatis (strict).
package learning

const (
	StatusAccepted      = "accepted"
	StatusWrong         = "wrong_answer"
	StatusRuntime       = "runtime_error"
	StatusTimeout       = "timeout"
	StatusRuleViolation = "rule_violation" // melanggar aturan penulisan kode; kode tidak dijalankan
	StatusSkipped       = "skipped"        // hanya untuk hasil per-test
	StatusPassed        = "passed"         // hanya untuk hasil per-test

	ModeExact    = "exact"
	ModeRegex    = "regex"
	ModeFunction = "function" // input = ekspresi pemanggilan, expected = nilai return (kanonik)
)

// SampleTest = contoh yang ditampilkan di soal. Untuk test regex (output berubah-ubah),
// Expected dikosongkan dan Description menjelaskan output yang diharapkan.
// Mode "function": Input = pemanggilan (mis. ganjil_genap(4)), Expected = nilai return.
type SampleTest struct {
	Input       string `json:"input"`
	Expected    string `json:"expected"`
	Description string `json:"description,omitempty"`
	Mode        string `json:"mode,omitempty"`
}

type Exercise struct {
	ID               int          `json:"id"`
	Slug             string       `json:"slug"`
	Title            string       `json:"title"`
	Story            string       `json:"story"`
	Description      string       `json:"description"`
	Difficulty       string       `json:"difficulty"`
	XP               int          `json:"xp"`
	PenaltyPercent   int          `json:"penalty_percent"`
	EstimatedMinutes int          `json:"estimated_minutes"`
	StarterCode      string       `json:"starter_code"`
	InputFormat      string       `json:"input_format"`
	OutputFormat     string       `json:"output_format"`
	Rules            Rules        `json:"rules"`
	Samples          []SampleTest `json:"samples"`
	TestTotal        int          `json:"test_total"` // semua test, termasuk yang tersembunyi
	Hints          HintState    `json:"hints"`
	Progress         Progress     `json:"progress"`

	FeedbackCorrect string `json:"-"`
	FeedbackWrong   string `json:"-"`
}

// Progress = status user pada satu tantangan.
type Progress struct {
	Solved           bool `json:"solved"`
	WrongCount       int  `json:"wrong_count"`
	PointsAwarded    int  `json:"points_awarded"`
	SolutionUnlocked bool `json:"solution_unlocked"` // pembahasan terbuka setelah gagal minimal 1x atau selesai
}

type Hint struct {
	Position int    `json:"position"`
	Content  string `json:"content"`
}

// HintState = hint yang SUDAH dibuka user (tombol "Hint Clue (1/3)").
type HintState struct {
	Total    int    `json:"total"`
	Revealed int    `json:"revealed"`
	Items    []Hint `json:"items"`
}

// RunResponse = isi panel Terminal untuk tombol "Jalankan Kode".
type RunResponse struct {
	Stdin    string  `json:"stdin"`
	Stdout   string  `json:"stdout"`
	Stderr   string  `json:"stderr"`
	ExitCode int     `json:"exit_code"`
	TimedOut bool    `json:"timed_out"`
	TimeMs   int64   `json:"time_ms"`
	MemoryKB int64   `json:"memory_kb"`
	Expected *string `json:"expected,omitempty"` // hanya jika memakai contoh test bawaan (mode exact/function)

	// Mode fungsi: pemanggilan yang dijalankan dan nilai return-nya (nil = tidak ada).
	Call        string  `json:"call,omitempty"`
	ReturnValue *string `json:"return_value,omitempty"`
}

type TestCase struct {
	Input       string
	Expected    string
	Hidden      bool
	Mode        string // ModeExact | ModeRegex
	Description string
}

type TestResult struct {
	Index       int    `json:"index"`
	Hidden      bool   `json:"hidden"`
	Status      string `json:"status"`
	Input       string `json:"input,omitempty"`
	Expected    string `json:"expected,omitempty"`
	Description string `json:"description,omitempty"` // pengganti expected untuk test regex
	Actual      string `json:"actual,omitempty"`      // mode fungsi: nilai return
	Error       string `json:"error,omitempty"`
	Mode        string `json:"mode,omitempty"`
}

type SubmitResult struct {
	SubmissionID int64        `json:"submission_id"`
	Status       string       `json:"status"`
	Passed       int          `json:"passed"`
	Total        int          `json:"total"`
	TimeMs       int64        `json:"time_ms"`   // terlama di antara semua test
	MemoryKB     int64        `json:"memory_kb"` // terbesar di antara semua test
	Results      []TestResult `json:"results"`
	RuleErrors   []string     `json:"rule_errors,omitempty"`

	// Diisi oleh handler Learning (tidak dipakai kompetisi).
	Feedback    string    `json:"feedback,omitempty"`
	Progress    *Progress `json:"progress,omitempty"`
	FirstTry    bool      `json:"first_try,omitempty"`
	NewlySolved bool      `json:"newly_solved,omitempty"`
	NewBadges   []string  `json:"new_badges,omitempty"`
}

// Solution = isi halaman Pembahasan (hanya setelah user pernah gagal atau sudah selesai).
type Solution struct {
	Slug     string         `json:"slug"`
	Title    string         `json:"title"`
	Code     string         `json:"code"`
	Reason   string         `json:"reason"`
	Feedback string         `json:"feedback_correct"`
	Tests    []SolutionTest `json:"tests"`
}

type SolutionTest struct {
	Index       int    `json:"index"`
	Hidden      bool   `json:"hidden"`
	Description string `json:"description"`
	Input       string `json:"input,omitempty"`
	Expected    string `json:"expected,omitempty"`
	Mode        string `json:"mode,omitempty"` // "function": Input = pemanggilan, Expected = nilai return
}

// PointsFor = poin tantangan: penuh jika benar di submit pertama, jika pernah gagal
// dipotong penalty persen (flat, dibulatkan ke bawah). 10 -> 7, 30 -> 21, 50 -> 35.
func PointsFor(xp, penaltyPercent, wrongCount int) int {
	if wrongCount == 0 {
		return xp
	}
	return xp * (100 - penaltyPercent) / 100
}

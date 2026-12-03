package learning

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"sync"
)

var severity = map[string]int{StatusAccepted: 0, StatusWrong: 1, StatusRuntime: 2, StatusTimeout: 3}

// Grade menjalankan kode terhadap semua test case (berurutan) dan mengembalikan
// verdict keseluruhan + hasil per test. Test "hidden" tidak membocorkan
// input / output yang diharapkan.
func Grade(ctx context.Context, runner CodeRunner, code string, tests []TestCase) (*SubmitResult, error) {
	return GradeParallel(ctx, runner, code, tests, 1)
}

// runOut = hasil mentah satu test dari runner.
type runOut struct {
	rr  RunResult
	err error
}

// GradeParallel sama dengan Grade, tetapi menjalankan sampai `workers` test bersamaan.
// Hasilnya identik dengan versi berurutan: penilaian dilakukan berurutan setelah semua
// run selesai, dan begitu satu test timeout, test sesudahnya tidak dijalankan
// (yang sedang berjalan dibatalkan) lalu ditandai "skipped".
func GradeParallel(ctx context.Context, runner CodeRunner, code string, tests []TestCase, workers int) (*SubmitResult, error) {
	matchers, err := compileMatchers(tests)
	if err != nil {
		return nil, err // data soal rusak, bukan kesalahan user
	}
	outs, stopAt := runAll(ctx, runner, code, tests, max(1, workers))

	res := &SubmitResult{Total: len(tests), Results: make([]TestResult, 0, len(tests))}
	overall := StatusAccepted
	for i, tc := range tests {
		if i > stopAt { // setelah timeout: tidak dijalankan
			res.Results = append(res.Results, TestResult{Index: i + 1, Hidden: tc.Hidden, Status: StatusSkipped})
			continue
		}
		if outs[i].err != nil {
			return nil, outs[i].err // masalah infrastruktur, bukan kesalahan user
		}
		tr := judgeOne(i, tc, matchers[i], outs[i].rr)
		res.TimeMs = max(res.TimeMs, outs[i].rr.DurationMs)
		res.MemoryKB = max(res.MemoryKB, outs[i].rr.MemoryKB)
		if tr.Status == StatusPassed {
			res.Passed++
		}
		res.Results = append(res.Results, tr)
		if v := verdictOf(tr.Status); severity[v] > severity[overall] {
			overall = v
		}
	}
	res.Status = overall
	return res, nil
}

// runAll menjalankan test dengan pool berisi `workers` goroutine. stopAt = indeks test
// pertama yang timeout (len(tests) bila tidak ada); test sesudahnya tidak dijalankan.
func runAll(ctx context.Context, runner CodeRunner, code string, tests []TestCase, workers int) ([]runOut, int) {
	n := len(tests)
	outs := make([]runOut, n)
	cancels := make([]context.CancelFunc, n)
	stopAt, next := n, 0
	var mu sync.Mutex
	var wg sync.WaitGroup

	work := func() {
		defer wg.Done()
		for {
			mu.Lock()
			if next >= n || next > stopAt {
				mu.Unlock()
				return
			}
			i := next
			next++
			tctx, cancel := context.WithCancel(ctx)
			cancels[i] = cancel
			mu.Unlock()

			stdin, call := tests[i].Input, ""
			if tests[i].Mode == ModeFunction {
				stdin, call = "", tests[i].Input
			}
			rr, err := runner.Run(tctx, code, stdin, call)
			cancel()

			mu.Lock()
			outs[i] = runOut{rr, err}
			if err == nil && rr.TimedOut && i < stopAt {
				stopAt = i // jangan buang waktu server untuk test sisanya
				for j := i + 1; j < n; j++ {
					if cancels[j] != nil {
						cancels[j]()
					}
				}
			}
			mu.Unlock()
		}
	}
	for range min(workers, n) {
		wg.Add(1)
		go work()
	}
	wg.Wait()
	return outs, stopAt
}

// judgeOne menilai hasil run satu test.
func judgeOne(i int, tc TestCase, match func(string) bool, rr RunResult) TestResult {
	fn := tc.Mode == ModeFunction
	tr := TestResult{Index: i + 1, Hidden: tc.Hidden}
	if fn {
		tr.Mode = ModeFunction
	}
	actual := rr.Stdout
	if fn {
		actual = rr.Return
	}

	switch {
	case rr.TimedOut:
		tr.Status = StatusTimeout
		tr.Error = "waktu habis (kemungkinan infinite loop atau terlalu lambat)"
	case rr.ExitCode != 0:
		tr.Status = StatusRuntime
		if !tc.Hidden {
			tr.Error = clip(strings.TrimSpace(rr.Stderr), 2000)
		}
	case fn && !rr.HasReturn:
		tr.Status = StatusRuntime
		tr.Error = "program berhenti sebelum fungsi selesai dipanggil (jangan pakai os._exit / menutup output)"
	case match(actual):
		tr.Status = StatusPassed
	default:
		tr.Status = StatusWrong
		if fn && rr.Return == "None" && strings.TrimSpace(rr.Stdout) != "" {
			tr.Error = "Fungsimu mencetak (print) hasil, tapi tidak me-return nilainya. Gunakan return."
		} else if fn && rr.Return == "None" {
			tr.Error = "Fungsimu tidak me-return apa pun (hasilnya None). Gunakan return."
		}
	}

	if !tc.Hidden {
		tr.Input = tc.Input
		if tc.Mode == ModeRegex {
			tr.Description = tc.Description
		} else {
			tr.Expected = tc.Expected
		}
		if tr.Status != StatusTimeout {
			tr.Actual = clip(actual, 2000)
		}
	}
	return tr
}

// RuleViolation = hasil submit yang ditolak sebelum dijalankan karena melanggar aturan kode.
func RuleViolation(violations []string, total int) *SubmitResult {
	return &SubmitResult{Status: StatusRuleViolation, Total: total, Results: []TestResult{}, RuleErrors: violations}
}

// compileMatchers menyiapkan pembanding output per test:
// exact = sama setelah normalize, regex = seluruh output (setelah normalize) cocok dengan pola.
func compileMatchers(tests []TestCase) ([]func(string) bool, error) {
	out := make([]func(string) bool, len(tests))
	for i, tc := range tests {
		switch tc.Mode {
		case ModeRegex:
			re, err := regexp.Compile(`\A(?:` + tc.Expected + `)\z`)
			if err != nil {
				return nil, fmt.Errorf("regex test %d tidak valid: %w", i+1, err)
			}
			out[i] = func(actual string) bool { return re.MatchString(normalize(actual)) }
		case ModeExact, "":
			want := normalize(tc.Expected)
			out[i] = func(actual string) bool { return normalize(actual) == want }
		case ModeFunction:
			want := strings.TrimSpace(tc.Expected)
			out[i] = func(actual string) bool { return strings.TrimSpace(actual) == want }
		default:
			return nil, fmt.Errorf("match_mode %q tidak dikenal (test %d)", tc.Mode, i+1)
		}
	}
	return out, nil
}

func verdictOf(testStatus string) string {
	if testStatus == StatusPassed {
		return StatusAccepted
	}
	return testStatus
}

// normalize: samakan akhir baris (\r\n), buang spasi di ujung tiap baris
// dan baris kosong di akhir. Spasi/tab di tengah baris tetap dibandingkan.
func normalize(s string) string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	lines := strings.Split(s, "\n")
	for i := range lines {
		lines[i] = strings.TrimRight(lines[i], " \t")
	}
	return strings.TrimRight(strings.Join(lines, "\n"), "\n")
}

func clip(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "..."
}

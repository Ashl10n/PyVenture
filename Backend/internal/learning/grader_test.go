package learning

import (
	"context"
	"testing"
	"time"
)

func newRunner() *PythonRunner {
	return &PythonRunner{PythonBin: "python3", Timeout: 1 * time.Second, MaxOutput: 4096}
}

var sumTests = []TestCase{
	{Input: "2\n3", Expected: "5"},
	{Input: "10\n-4", Expected: "6"},
	{Input: "7\n8", Expected: "15", Hidden: true},
}

func grade(t *testing.T, code string) *SubmitResult {
	t.Helper()
	res, err := Grade(context.Background(), newRunner(), code, sumTests)
	if err != nil {
		t.Fatal(err)
	}
	return res
}

func TestAccepted(t *testing.T) {
	res := grade(t, "a=int(input())\nb=int(input())\nprint(a+b)\n")
	if res.Status != StatusAccepted || res.Passed != 3 {
		t.Fatalf("got %+v", res)
	}
}

func TestWrongAnswerHidesHiddenTest(t *testing.T) {
	res := grade(t, "a=int(input())\nb=int(input())\nprint(a*b)\n")
	if res.Status != StatusWrong {
		t.Fatalf("status = %s", res.Status)
	}
	h := res.Results[2]
	if !h.Hidden || h.Input != "" || h.Expected != "" || h.Actual != "" {
		t.Fatalf("hidden test bocor: %+v", h)
	}
}

func TestRuntimeError(t *testing.T) {
	res := grade(t, "print(undefined_name)\n")
	if res.Status != StatusRuntime || res.Results[0].Error == "" {
		t.Fatalf("got %+v", res)
	}
}

func TestTimeoutSkipsRemaining(t *testing.T) {
	res := grade(t, "while True:\n    pass\n")
	if res.Status != StatusTimeout || res.Results[1].Status != StatusSkipped {
		t.Fatalf("got %+v", res)
	}
}

func TestNormalizeIgnoresTrailingWhitespace(t *testing.T) {
	res := grade(t, "a=int(input())\nb=int(input())\nprint(a+b, end='  \\n\\n')\n")
	if res.Status != StatusAccepted {
		t.Fatalf("got %+v", res)
	}
}

func TestRegexMode(t *testing.T) {
	tests := []TestCase{{Input: "", Expected: `4\.0\n20\d\d`, Mode: ModeRegex, Description: "4.0 lalu tahun"}}
	res, err := Grade(context.Background(), newRunner(), "print(4.0)\nprint(2026)\n", tests)
	if err != nil {
		t.Fatal(err)
	}
	if res.Status != StatusAccepted {
		t.Fatalf("got %+v", res)
	}
	if r := res.Results[0]; r.Expected != "" || r.Description == "" {
		t.Fatalf("test regex harus menampilkan deskripsi, bukan pola: %+v", r)
	}
	res, _ = Grade(context.Background(), newRunner(), "print(4.0)\nprint('x2026')\n", tests)
	if res.Status != StatusWrong {
		t.Fatalf("regex harus cocok untuk SELURUH output: %+v", res)
	}
}

func TestInvalidRegexIsServerError(t *testing.T) {
	_, err := Grade(context.Background(), newRunner(), "print(1)", []TestCase{{Expected: "(", Mode: ModeRegex}})
	if err == nil {
		t.Fatal("regex tidak valid harus menjadi error, bukan verdict user")
	}
}

package learning

import (
	"context"
	"strings"
	"testing"
	"time"
)

func runCall(t *testing.T, code, call string) RunResult {
	t.Helper()
	r := &PythonRunner{PythonBin: "python3", Timeout: 2 * time.Second, MaxOutput: 4096}
	res, err := r.Run(context.Background(), code, "", call)
	if err != nil {
		t.Fatal(err)
	}
	return res
}

func TestCanonicalReturn(t *testing.T) {
	code := `def f(x):
    print("debug", x)
    return x
`
	for call, want := range map[string]string{
		`f(5)`:                     `5`,
		`f(5.0)`:                   `5`,
		`f(0.1 + 0.2)`:             `0.3`,
		`f("genap")`:               `'genap'`,
		`f(True)`:                  `True`,
		`f(None)`:                  `None`,
		`f([1, "a", (2,)])`:        `[1, 'a', (2,)]`,
		`f({"b": 2, "a": [1.50]})`: `{'a': [1.5], 'b': 2}`,
		`f({3, 1, 2})`:             `{1, 2, 3}`,
	} {
		res := runCall(t, code, call)
		if !res.HasReturn || res.Return != want || res.ExitCode != 0 {
			t.Errorf("%s -> return %q (ada=%v, exit %d, stderr %q), mau %q", call, res.Return, res.HasReturn, res.ExitCode, res.Stderr, want)
		}
		if strings.Contains(res.Stdout, returnMark) || !strings.HasPrefix(res.Stdout, "debug ") {
			t.Errorf("%s: stdout tidak bersih: %q", call, res.Stdout)
		}
	}
}

func TestFunctionModeErrors(t *testing.T) {
	res := runCall(t, "def lain(x):\n    return x\n", "ganjil_genap(4)")
	if res.ExitCode == 0 || !strings.Contains(res.Stderr, "fungsi 'ganjil_genap' belum dibuat") {
		t.Errorf("fungsi tidak ada: %+v", res)
	}
	res = runCall(t, "def f(x):\n    return 1 / x\n", "f(0)")
	if res.ExitCode == 0 || !strings.Contains(res.Stderr, `File "main.py", line 2, in f`) || strings.Contains(res.Stderr, "<test>") {
		t.Errorf("exception di fungsi: %q", res.Stderr)
	}
	res = runCall(t, "import sys\nsys.exit(0)\ndef f():\n    return 1\n", "f()")
	if res.ExitCode == 0 {
		t.Errorf("exit() di modul seharusnya tidak membuat fungsi f ada: %+v", res)
	}
	res = runCall(t, "print('x' * 100000)\ndef f():\n    return 7\n", "f()")
	if !res.HasReturn || res.Return != "7" {
		t.Errorf("return hilang saat output dipotong: %+v", res.Return)
	}
}

var parityTests = []TestCase{
	{Input: "ganjil_genap(4)", Expected: "'genap'", Mode: ModeFunction},
	{Input: "ganjil_genap(7)", Expected: "'ganjil'", Mode: ModeFunction},
	{Input: "ganjil_genap(0)", Expected: "'genap'", Mode: ModeFunction, Hidden: true},
	{Input: "ganjil_genap(-3)", Expected: "'ganjil'", Mode: ModeFunction, Hidden: true},
}

func gradeFn(t *testing.T, code string) *SubmitResult {
	t.Helper()
	res, err := Grade(context.Background(), newRunner(), code, parityTests)
	if err != nil {
		t.Fatal(err)
	}
	return res
}

func TestGradeFunctionAccepted(t *testing.T) {
	res := gradeFn(t, "def ganjil_genap(n):\n    if n % 2 == 0:\n        return 'genap'\n    return 'ganjil'\n")
	if res.Status != StatusAccepted || res.Passed != 4 {
		t.Fatalf("%+v", res)
	}
	if r := res.Results[0]; r.Mode != ModeFunction || r.Input != "ganjil_genap(4)" || r.Actual != "'genap'" {
		t.Fatalf("hasil contoh: %+v", r)
	}
}

func TestGradeFunctionHardcodeFailsHidden(t *testing.T) {
	// Hanya menghafal contoh yang terlihat: gagal di test tersembunyi.
	res := gradeFn(t, "def ganjil_genap(n):\n    return {4: 'genap', 7: 'ganjil'}.get(n)\n")
	if res.Status != StatusWrong || res.Passed != 2 {
		t.Fatalf("%+v", res)
	}
	if h := res.Results[2]; h.Input != "" || h.Expected != "" || h.Actual != "" {
		t.Fatalf("test tersembunyi bocor: %+v", h)
	}
}

func TestGradeFunctionPrintInsteadOfReturn(t *testing.T) {
	res := gradeFn(t, "def ganjil_genap(n):\n    print('genap' if n % 2 == 0 else 'ganjil')\n")
	if res.Status != StatusWrong || !strings.Contains(res.Results[0].Error, "tidak me-return") {
		t.Fatalf("%+v", res.Results[0])
	}
}

func TestGradeFunctionForgedMarkerDoesNotHelp(t *testing.T) {
	// Mencetak penanda return palsu tidak berguna: penanda terakhir milik sandbox.
	res := gradeFn(t, "import sys\ndef ganjil_genap(n):\n    sys.stdout.write('\\x00PYV-RETURN\\x00\\'genap\\'\\n')\n    return 'salah'\n")
	if res.Passed != 0 {
		t.Fatalf("penanda palsu diterima: %+v", res)
	}
}

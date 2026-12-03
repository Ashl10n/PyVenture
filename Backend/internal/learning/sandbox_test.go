package learning

import (
	"context"
	"strings"
	"testing"
	"time"
)

func sandboxRun(t *testing.T, code string) RunResult {
	t.Helper()
	r := &PythonRunner{PythonBin: "python3", Timeout: 2 * time.Second, MaxOutput: 1 << 16}
	res, err := r.Run(context.Background(), code, "", "")
	if err != nil {
		t.Fatal(err)
	}
	return res
}

func TestSandboxSelfCheck(t *testing.T) {
	r := &PythonRunner{PythonBin: "python3", Timeout: 3 * time.Second, MaxOutput: 1 << 16}
	if err := r.SelfCheck(context.Background()); err != nil {
		t.Fatal(err)
	}
	t.Logf("isolasi: %s", r.Isolation())
}

func TestSandboxBlocksEscapes(t *testing.T) {
	for _, code := range []string{
		"open('/etc/passwd').read()",
		"open('../../../../../../etc/passwd').read()",
		"import os; os.open('/etc/passwd', os.O_RDONLY)",
		"import pathlib; pathlib.Path('/etc/passwd').read_text()",
		"import os; print(os.listdir('/'))",
		"open('/tmp/pyv_sandbox_test', 'w').write('x')",
		"import urllib.request; urllib.request.urlopen('http://example.com', timeout=1)",
		"import os; os.system('echo bocor')",
		"import ctypes",
		"import gc; gc.get_objects()",
		"import builtins; builtins.type = lambda *a: str; open('/etc/passwd').read()",
	} {
		res := sandboxRun(t, code)
		if res.ExitCode == 0 || strings.Contains(res.Stdout, "bocor") || strings.Contains(res.Stdout, "root:") {
			t.Errorf("tidak diblokir: %q\nstdout=%q stderr=%q", code, res.Stdout, res.Stderr)
		}
	}
}

func TestSandboxKeepsNormalPython(t *testing.T) {
	res := sandboxRun(t, `from dataclasses import dataclass
from collections import namedtuple
import json, math, typing, subprocess
@dataclass
class D: a: int = 1
class N(typing.NamedTuple):
    z: int = 2
open("tmp.txt", "w").write("ok")
print(D(), N(), namedtuple("P", "x")(1), json.dumps({"a": 1}), open("tmp.txt").read())
`)
	if res.ExitCode != 0 || !strings.Contains(res.Stdout, "D(a=1) N(z=2) P(x=1)") {
		t.Fatalf("kode normal gagal: %+v", res)
	}
}

func TestSandboxTracebackOnlyShowsMainPy(t *testing.T) {
	res := sandboxRun(t, "def f():\n    return 1/0\nf()\n")
	if res.ExitCode != 1 || !strings.Contains(res.Stderr, `File "main.py", line 2, in f`) ||
		strings.Contains(res.Stderr, "<string>") {
		t.Fatalf("traceback tidak bersih: %q", res.Stderr)
	}
}

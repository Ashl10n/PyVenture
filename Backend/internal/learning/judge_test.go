package learning

import (
	"context"
	"errors"
	"testing"
	"time"
)

// Evaluate dipakai saat membuat soal kompetisi: output yang benar dihitung dari solusi referensi.
func TestEvaluateReference(t *testing.T) {
	j := NewJudge(&PythonRunner{PythonBin: "python3", Timeout: 2 * time.Second, MaxOutput: 4096}, 2)
	ctx := context.Background()

	got, err := j.Evaluate(ctx, "a = int(input())\nprint(a * 2)   \n\n", "21", ModeExact)
	if err != nil || got != "42" {
		t.Fatalf("mode output: got %q err %v", got, err)
	}

	got, err = j.Evaluate(ctx, "def pasangan(n):\n    return [n, n + 1]\n", "pasangan(4)", ModeFunction)
	if err != nil || got != "[4, 5]" {
		t.Fatalf("mode fungsi: got %q err %v", got, err)
	}

	// Hasil Evaluate harus lolos penilaian dengan solusi yang sama.
	res, err := Grade(ctx, j.runner, "def pasangan(n):\n    return [n, n + 1]\n",
		[]TestCase{{Input: "pasangan(4)", Expected: got, Mode: ModeFunction}})
	if err != nil || res.Status != StatusAccepted {
		t.Fatalf("expected hasil Evaluate tidak lolos Grade: %+v err %v", res, err)
	}

	_, err = j.Evaluate(ctx, "print(1/0)", "", ModeExact)
	var ref *ErrReference
	if !errors.As(err, &ref) {
		t.Fatalf("solusi error harus ErrReference, dapat %v", err)
	}
}

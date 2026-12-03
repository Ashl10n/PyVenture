package learning

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// scriptRunner: hasil per input ditentukan skrip, dengan jeda supaya urutan selesai acak.
// Input "TIMEOUT" -> timed out, "CRASH" -> exit 1, "INFRA" -> error infrastruktur,
// selain itu stdout = input. Mencatat berapa run yang dibatalkan.
type scriptRunner struct {
	cancelled atomic.Int32
	running   atomic.Int32
	peak      atomic.Int32
	mu        sync.Mutex
}

func (s *scriptRunner) Run(ctx context.Context, code, stdin, call string) (RunResult, error) {
	in := stdin + call
	n := s.running.Add(1)
	defer s.running.Add(-1)
	s.mu.Lock()
	if n > s.peak.Load() {
		s.peak.Store(n)
	}
	s.mu.Unlock()

	delay := time.Duration(len(in)%4+1) * 15 * time.Millisecond
	select {
	case <-ctx.Done():
		s.cancelled.Add(1)
		return RunResult{}, ctx.Err()
	case <-time.After(delay):
	}
	switch {
	case strings.HasPrefix(in, "TIMEOUT"):
		select { // run yang timeout memakan waktu lebih lama
		case <-ctx.Done():
			s.cancelled.Add(1)
			return RunResult{}, ctx.Err()
		case <-time.After(60 * time.Millisecond):
		}
		return RunResult{TimedOut: true, DurationMs: 3000}, nil
	case strings.HasPrefix(in, "CRASH"):
		return RunResult{ExitCode: 1, Stderr: "Traceback\nValueError: x", DurationMs: 7}, nil
	case strings.HasPrefix(in, "INFRA"):
		return RunResult{}, errors.New("python tidak ditemukan")
	case strings.HasPrefix(in, "wait"): // lama, tapi bisa dibatalkan
		select {
		case <-ctx.Done():
			s.cancelled.Add(1)
			return RunResult{}, ctx.Err()
		case <-time.After(400 * time.Millisecond):
		}
	case strings.HasPrefix(in, "slow"):
		time.Sleep(80 * time.Millisecond) // tidak bisa dibatalkan, seperti proses yang sudah jalan
	}
	return RunResult{Stdout: in, DurationMs: int64(len(in)), MemoryKB: int64(len(in) * 10)}, nil
}

func tc(in, want string, hidden bool) TestCase {
	return TestCase{Input: in, Expected: want, Hidden: hidden}
}

func TestGradeParallelMatchesSequential(t *testing.T) {
	cases := map[string][]TestCase{
		"semua lolos": {tc("a", "a", false), tc("bb", "bb", false), tc("ccc", "ccc", true), tc("dddd", "dddd", true)},
		"salah & crash": {tc("a", "a", false), tc("bb", "XX", false), tc("CRASH", "x", true), tc("dddd", "dddd", true)},
		"timeout di tengah": {
			tc("a", "a", false), tc("TIMEOUT", "x", false), tc("ccc", "ccc", true), tc("slow", "slow", true), tc("wait", "wait", true),
		},
		"timeout pertama": {tc("TIMEOUT", "x", true), tc("bb", "bb", false), tc("ccc", "ccc", false)},
		"timeout terakhir": {tc("a", "a", false), tc("bb", "XX", true), tc("TIMEOUT", "x", true)},
		"fungsi": {
			{Input: "f(1)", Expected: "f(1)", Mode: ModeFunction}, {Input: "f(2)", Expected: "zz", Mode: ModeFunction, Hidden: true},
		},
	}
	for name, tests := range cases {
		want, err := Grade(context.Background(), &scriptRunner{}, "code", tests)
		if err != nil {
			t.Fatalf("%s: sekuensial error %v", name, err)
		}
		for _, workers := range []int{2, 3, 8} {
			for range 5 { // ulangi: urutan selesai goroutine berbeda-beda
				got, err := GradeParallel(context.Background(), &scriptRunner{}, "code", tests, workers)
				if err != nil {
					t.Fatalf("%s/%d: paralel error %v", name, workers, err)
				}
				if !reflect.DeepEqual(got, want) {
					t.Fatalf("%s/%d workers: hasil beda\n got  %+v\n want %+v", name, workers, got, want)
				}
			}
		}
	}
}

func TestGradeParallelInfraError(t *testing.T) {
	tests := []TestCase{tc("a", "a", false), tc("INFRA", "x", false), tc("ccc", "ccc", true)}
	if _, err := GradeParallel(context.Background(), &scriptRunner{}, "code", tests, 3); err == nil {
		t.Fatal("error infrastruktur harus diteruskan")
	}
	// Error infrastruktur SETELAH timeout diabaikan (test itu memang tidak dinilai), sama seperti sekuensial.
	tests = []TestCase{tc("TIMEOUT", "x", false), tc("INFRA", "x", false)}
	res, err := GradeParallel(context.Background(), &scriptRunner{}, "code", tests, 2)
	if err != nil || res.Status != StatusTimeout || res.Results[1].Status != StatusSkipped {
		t.Fatalf("got %+v err %v", res, err)
	}
}

func TestGradeParallelRespectsWorkersAndCancels(t *testing.T) {
	r := &scriptRunner{}
	var tests []TestCase
	for range 8 {
		tests = append(tests, tc("dd", "dd", true))
	}
	if _, err := GradeParallel(context.Background(), r, "code", tests, 3); err != nil {
		t.Fatal(err)
	}
	if p := r.peak.Load(); p > 3 || p < 2 {
		t.Fatalf("run bersamaan maksimal %d, mau 2..3", p)
	}

	// Timeout di test pertama: run berikutnya yang sedang berjalan harus dibatalkan.
	r = &scriptRunner{}
	tests = []TestCase{tc("TIMEOUT", "x", false), tc("wait1", "a", true), tc("wait2", "a", true), tc("wait3", "a", true)}
	if _, err := GradeParallel(context.Background(), r, "code", tests, 4); err != nil {
		t.Fatal(err)
	}
	if r.cancelled.Load() == 0 {
		t.Fatal("run setelah timeout seharusnya dibatalkan")
	}
}

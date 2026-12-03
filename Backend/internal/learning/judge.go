package learning

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"pyventure/internal/httpx"
)

var ErrBusy = errors.New("judge sedang penuh")

const (
	MaxCodeBytes  = 20_000
	MaxStdinBytes = 10_000
)

// Judge membungkus runner + pembatas eksekusi paralel. Dipakai bersama oleh
// Learning dan Kompetisi, jadi total kode yang berjalan bersamaan tetap
// dibatasi satu angka (server gratisan = RAM kecil).
type Judge struct {
	runner CodeRunner
	sem    chan struct{}
	// refSem: Evaluate (membuat soal kompetisi) memakai paling banyak 1 slot,
	// supaya Run/Submit learner tidak kehabisan slot selama soal dihitung.
	refSem chan struct{}
}

func NewJudge(runner CodeRunner, maxConcurrent int) *Judge {
	return &Judge{runner: runner, sem: make(chan struct{}, maxConcurrent), refSem: make(chan struct{}, 1)}
}

func (j *Judge) acquire() (release func(), err error) {
	select {
	case j.sem <- struct{}{}:
		return func() { <-j.sem }, nil
	default:
		return nil, ErrBusy
	}
}

// Grade mengembalikan ErrBusy kalau semua slot sedang dipakai.
// Satu slot wajib; slot lain yang sedang kosong ikut dipinjam supaya test case
// berjalan bersamaan (total proses tetap <= maxConcurrent).
func (j *Judge) Grade(ctx context.Context, code string, tests []TestCase) (*SubmitResult, error) {
	release, err := j.acquire()
	if err != nil {
		return nil, err
	}
	defer release()

	extra := 0
borrow:
	for extra < len(tests)-1 {
		select {
		case j.sem <- struct{}{}:
			extra++
		default:
			break borrow
		}
	}
	defer func() {
		for range extra {
			<-j.sem
		}
	}()
	return GradeParallel(ctx, j.runner, code, tests, 1+extra)
}

// ErrReference = solusi referensi gagal dijalankan pada satu input (dipakai saat membuat soal).
type ErrReference struct{ Reason string }

func (e *ErrReference) Error() string { return e.Reason }

// Evaluate menjalankan solusi referensi pada satu input dan mengembalikan nilai yang
// disimpan sebagai expected_output: stdout yang sudah dinormalisasi (mode exact) atau
// nilai return kanonik (mode function, input = ekspresi pemanggilan).
func (j *Judge) Evaluate(ctx context.Context, code, input, mode string) (string, error) {
	// Pembuatan soal tidak mendesak: tunggu slot kosong (bukan langsung ErrBusy),
	// satu per satu (refSem), jadi slot lain tetap untuk learner.
	select {
	case j.refSem <- struct{}{}:
	case <-ctx.Done():
		return "", ctx.Err()
	}
	defer func() { <-j.refSem }()
	select {
	case j.sem <- struct{}{}:
	case <-ctx.Done():
		return "", ctx.Err()
	}
	defer func() { <-j.sem }()

	stdin, call := input, ""
	if mode == ModeFunction {
		stdin, call = "", input
	}
	rr, err := j.runner.Run(ctx, code, stdin, call)
	if err != nil {
		return "", err
	}
	switch {
	case rr.TimedOut:
		return "", &ErrReference{"waktu habis"}
	case rr.ExitCode != 0:
		lines := strings.Split(strings.TrimSpace(rr.Stderr), "\n")
		return "", &ErrReference{"error: " + clip(lines[len(lines)-1], 300)}
	case mode == ModeFunction && !rr.HasReturn:
		return "", &ErrReference{"fungsi tidak selesai dipanggil"}
	case mode == ModeFunction:
		return strings.TrimSpace(rr.Return), nil
	default:
		return normalize(rr.Stdout), nil
	}
}

// RunSample = tombol "Jalankan Kode": jalankan apa adanya, tidak dinilai, tidak disimpan.
// Tanpa stdin, dipakai input contoh pertama (lengkap dengan output yang diharapkan
// bila contoh itu bermode exact/function). Pada soal mode fungsi, "stdin" dari request
// adalah ekspresi pemanggilan (mis. ganjil_genap(4)).
func (j *Judge) RunSample(ctx context.Context, code string, stdin *string, tests []TestCase) (*RunResponse, error) {
	resp := &RunResponse{}
	fn := len(tests) > 0 && tests[0].Mode == ModeFunction
	input := ""
	if stdin != nil {
		input = *stdin
		for _, t := range tests { // pemanggilan sama dengan contoh -> tampilkan expected-nya
			if !t.Hidden && t.Input == input && t.Mode != ModeRegex {
				exp := t.Expected
				resp.Expected = &exp
				break
			}
		}
	} else {
		for _, t := range tests {
			if !t.Hidden {
				input = t.Input
				if t.Mode != ModeRegex {
					exp := t.Expected
					resp.Expected = &exp
				}
				break
			}
		}
	}
	call := ""
	if fn {
		call = input
		resp.Call = input
	} else {
		resp.Stdin = input
	}

	release, err := j.acquire()
	if err != nil {
		return nil, err
	}
	defer release()
	rr, err := j.runner.Run(ctx, code, resp.Stdin, call)
	if err != nil {
		return nil, err
	}
	if rr.HasReturn {
		ret := rr.Return
		resp.ReturnValue = &ret
	}
	resp.Stdout, resp.Stderr, resp.ExitCode = rr.Stdout, rr.Stderr, rr.ExitCode
	resp.TimedOut, resp.TimeMs, resp.MemoryKB = rr.TimedOut, rr.DurationMs, rr.MemoryKB
	return resp, nil
}

// CodeRequest = body tombol Jalankan / Submit.
type CodeRequest struct {
	Code  string  `json:"code"`
	Stdin *string `json:"stdin"` // hanya untuk Jalankan; nil = pakai contoh pertama
}

// DecodeCode membaca dan memvalidasi CodeRequest. Respons error dikirim di sini.
func DecodeCode(w http.ResponseWriter, r *http.Request) (CodeRequest, bool) {
	var req CodeRequest
	if err := httpx.Decode(w, r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return req, false
	}
	switch {
	case strings.TrimSpace(req.Code) == "":
		httpx.Error(w, http.StatusBadRequest, "kode tidak boleh kosong")
	case len(req.Code) > MaxCodeBytes:
		httpx.Error(w, http.StatusBadRequest, "kode terlalu panjang (maks 20 KB)")
	case req.Stdin != nil && len(*req.Stdin) > MaxStdinBytes:
		httpx.Error(w, http.StatusBadRequest, "input terlalu panjang (maks 10 KB)")
	default:
		return req, true
	}
	return req, false
}

// WriteRunError menerjemahkan error Judge menjadi respons HTTP.
func WriteRunError(w http.ResponseWriter, err error) {
	if errors.Is(err, ErrBusy) {
		httpx.Error(w, http.StatusTooManyRequests, "server sedang sibuk menjalankan kode, coba lagi sebentar")
		return
	}
	httpx.Error(w, http.StatusInternalServerError, "gagal menjalankan kode")
}

package learning

import (
	"context"
	"errors"
	"log"
	"net/http"

	"pyventure/internal/auth"
	"pyventure/internal/httpx"
)

// Gate memutuskan apakah sebuah tantangan boleh dibuka user (modulnya terbuka,
// kuis modul sudah lulus, dan tantangan sebelumnya sudah selesai). Diisi dari
// paket course supaya learning tidak perlu tahu isi tabel stage/kuis.
type Gate interface {
	ExerciseUnlocked(ctx context.Context, userID string, exerciseID int) (bool, error)
}

// Rewarder memberi badge yang syaratnya baru terpenuhi; mengembalikan nama badge baru.
type Rewarder interface {
	Award(ctx context.Context, userID string) ([]string, error)
}

type Handler struct {
	Repo    *Repo
	Judge   *Judge
	Gate    Gate
	Rewards Rewarder
}

// Routes mendaftarkan endpoint. protect = middleware JWT.
func (h *Handler) Routes(mux *http.ServeMux, protect func(http.Handler) http.Handler) {
	mux.Handle("GET /api/exercises/{slug}", protect(http.HandlerFunc(h.Get)))
	mux.Handle("POST /api/exercises/{slug}/run", protect(http.HandlerFunc(h.Run)))
	mux.Handle("POST /api/exercises/{slug}/submit", protect(http.HandlerFunc(h.Submit)))
	mux.Handle("GET /api/exercises/{slug}/solution", protect(http.HandlerFunc(h.Solution)))
	mux.Handle("POST /api/exercises/{slug}/hints/next", protect(http.HandlerFunc(h.NextHint)))
}

// loadAllowed mengambil tantangan berdasarkan slug di URL dan memastikan user
// boleh mengaksesnya. Respons error dikirim di sini; false = handler berhenti.
func (h *Handler) loadAllowed(w http.ResponseWriter, r *http.Request) (*Exercise, bool) {
	userID := auth.UserID(r.Context())
	ex, err := h.Repo.BySlug(r.Context(), r.PathValue("slug"), userID)
	if errors.Is(err, ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "tantangan tidak ditemukan")
		return nil, false
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil tantangan")
		return nil, false
	}
	ok, err := h.Gate.ExerciseUnlocked(r.Context(), userID, ex.ID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal memeriksa akses tantangan")
		return nil, false
	}
	if !ok {
		httpx.Error(w, http.StatusForbidden, "tantangan ini masih terkunci: lulus kuis modul dan selesaikan tantangan sebelumnya dulu")
		return nil, false
	}
	return ex, true
}

// Get: seluruh isi halaman eksekusi kode (soal, format I/O, contoh, aturan, hint, progres).
func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	ex, ok := h.loadAllowed(w, r)
	if !ok {
		return
	}
	userID := auth.UserID(r.Context())
	if err := h.Repo.MarkShown(r.Context(), userID, ex.ID); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mencatat progres")
		return
	}
	hints, err := h.Repo.HintState(r.Context(), userID, ex.ID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil hint")
		return
	}
	ex.Hints = hints
	httpx.JSON(w, http.StatusOK, ex)
}

func (h *Handler) Run(w http.ResponseWriter, r *http.Request) {
	req, ok := DecodeCode(w, r)
	if !ok {
		return
	}
	ex, ok := h.loadAllowed(w, r)
	if !ok {
		return
	}
	tests, err := h.Repo.TestCases(r.Context(), ex.ID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil contoh test")
		return
	}
	resp, err := h.Judge.RunSample(r.Context(), req.Code, req.Stdin, tests)
	if err != nil {
		WriteRunError(w, err)
		return
	}
	httpx.JSON(w, http.StatusOK, resp)
}

// Submit = tombol "Submit Solusi": cek aturan kode, nilai terhadap semua test,
// simpan, perbarui progres (penalti) dan badge.
func (h *Handler) Submit(w http.ResponseWriter, r *http.Request) {
	req, ok := DecodeCode(w, r)
	if !ok {
		return
	}
	ex, ok := h.loadAllowed(w, r)
	if !ok {
		return
	}
	tests, err := h.Repo.TestCases(r.Context(), ex.ID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil test case")
		return
	}
	if len(tests) == 0 {
		httpx.Error(w, http.StatusConflict, "tantangan ini belum punya test case")
		return
	}

	var res *SubmitResult
	if v := ex.Rules.Check(req.Code); len(v) > 0 {
		res = RuleViolation(v, len(tests))
	} else if res, err = h.Judge.Grade(r.Context(), req.Code, tests); err != nil {
		WriteRunError(w, err)
		return
	}

	userID := auth.UserID(r.Context())
	out, err := h.Repo.RecordSubmission(r.Context(), userID, ex, req.Code, res)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal menyimpan submission")
		return
	}
	res.Progress, res.FirstTry, res.NewlySolved = &out.Progress, out.FirstTry, out.NewlySolved
	if res.Status == StatusAccepted {
		res.Feedback = ex.FeedbackCorrect
	} else {
		res.Feedback = ex.FeedbackWrong
	}
	if out.NewlySolved {
		// Badge gagal diberikan tidak membatalkan submission yang sudah tersimpan;
		// syaratnya dihitung ulang pada submit/kuis berikutnya.
		if res.NewBadges, err = h.Rewards.Award(r.Context(), userID); err != nil {
			log.Printf("award badge: %v", err)
		}
	}
	httpx.JSON(w, http.StatusOK, res)
}

// Solution = halaman Pembahasan: terbuka setelah gagal submit minimal sekali atau sudah selesai.
func (h *Handler) Solution(w http.ResponseWriter, r *http.Request) {
	ex, ok := h.loadAllowed(w, r)
	if !ok {
		return
	}
	if !ex.Progress.SolutionUnlocked {
		httpx.Error(w, http.StatusForbidden, "pembahasan terbuka setelah kamu mencoba submit tantangan ini")
		return
	}
	s, err := h.Repo.Solution(r.Context(), ex)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil pembahasan")
		return
	}
	httpx.JSON(w, http.StatusOK, s)
}

// NextHint = tombol "Hint Clue": buka satu hint berikutnya.
func (h *Handler) NextHint(w http.ResponseWriter, r *http.Request) {
	ex, ok := h.loadAllowed(w, r)
	if !ok {
		return
	}
	userID := auth.UserID(r.Context())
	err := h.Repo.RevealNextHint(r.Context(), userID, ex.ID)
	if errors.Is(err, ErrNoHints) {
		httpx.Error(w, http.StatusConflict, "tantangan ini belum punya hint")
		return
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal membuka hint")
		return
	}
	hints, err := h.Repo.HintState(r.Context(), userID, ex.ID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil hint")
		return
	}
	httpx.JSON(w, http.StatusOK, hints)
}

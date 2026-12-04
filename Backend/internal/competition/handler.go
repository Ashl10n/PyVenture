package competition

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"

	"pyventure/internal/auth"
	"pyventure/internal/httpx"
	"pyventure/internal/learning"
)

type Handler struct {
	Repo     *Repo
	Learning *learning.Repo // dipakai untuk mengambil test case soal
	Judge    *learning.Judge

	// IsAdmin: hanya admin yang boleh membuat kompetisi (dan melihat bank soal).
	// Kompetisi buatan user memberi hadiah XP ke leaderboard global, jadi kalau
	// dibuka untuk semua orang, XP bisa di-farm dengan kompetisi buatan sendiri.
	IsAdmin func(ctx context.Context) bool
}

func (h *Handler) requireAdmin(w http.ResponseWriter, r *http.Request) bool {
	if h.IsAdmin != nil && h.IsAdmin(r.Context()) {
		return true
	}
	httpx.Error(w, http.StatusForbidden, "hanya admin yang bisa membuat atau mengelola kompetisi")
	return false
}

func (h *Handler) Routes(mux *http.ServeMux, protect func(http.Handler) http.Handler) {
	mux.Handle("GET /api/competitions", protect(http.HandlerFunc(h.List)))
	mux.Handle("POST /api/competitions", protect(http.HandlerFunc(h.Create)))
	mux.Handle("GET /api/competitions/bank", protect(http.HandlerFunc(h.Bank)))
	mux.Handle("POST /api/competitions/join-code", protect(http.HandlerFunc(h.JoinCode)))
	mux.Handle("GET /api/competitions/{slug}", protect(http.HandlerFunc(h.Get)))
	mux.Handle("GET /api/competitions/{slug}/edit", protect(http.HandlerFunc(h.EditData)))
	mux.Handle("PUT /api/competitions/{slug}", protect(http.HandlerFunc(h.Update)))
	mux.Handle("DELETE /api/competitions/{slug}", protect(http.HandlerFunc(h.Delete)))
	mux.Handle("POST /api/competitions/{slug}/join", protect(http.HandlerFunc(h.Join)))
	mux.Handle("GET /api/competitions/{slug}/leaderboard", protect(http.HandlerFunc(h.Leaderboard)))
	mux.Handle("POST /api/competitions/{slug}/problems/{label}/run", protect(http.HandlerFunc(h.Run)))
	mux.Handle("POST /api/competitions/{slug}/problems/{label}/submit", protect(http.HandlerFunc(h.Submit)))
}

func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	items, err := h.Repo.List(r.Context(), auth.UserID(r.Context()))
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil daftar kompetisi")
		return
	}
	httpx.JSON(w, http.StatusOK, items)
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdmin(w, r) {
		return
	}
	var in NewCompetition
	if err := httpx.Decode(w, r, &in); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	slug, err := h.Repo.Create(r.Context(), h.Judge, auth.UserID(r.Context()), in)
	var verr *ValidationError
	switch {
	case errors.As(err, &verr):
		httpx.Error(w, http.StatusBadRequest, verr.Msg)
	case errors.Is(err, context.DeadlineExceeded):
		httpx.Error(w, http.StatusGatewayTimeout, "menghitung output soal terlalu lama, kurangi jumlah test")
	case err != nil:
		log.Printf("buat kompetisi: %v", err)
		httpx.Error(w, http.StatusInternalServerError, "gagal membuat kompetisi")
	default:
		h.respond(w, r, slug, http.StatusCreated)
	}
}

// Bank = daftar soal yang bisa dipilih saat membuat kompetisi.
func (h *Handler) Bank(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdmin(w, r) {
		return
	}
	items, err := h.Repo.Bank(r.Context(), auth.UserID(r.Context()))
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil bank soal")
		return
	}
	httpx.JSON(w, http.StatusOK, items)
}

// JoinCode = ikut kompetisi (publik maupun private) lewat kode undangan.
func (h *Handler) JoinCode(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Code string `json:"code"`
	}
	if err := httpx.Decode(w, r, &in); err != nil || NormalizeInviteCode(in.Code) == "" {
		httpx.Error(w, http.StatusBadRequest, "kode undangan wajib diisi")
		return
	}
	slug, err := h.Repo.JoinByCode(r.Context(), auth.UserID(r.Context()), in.Code)
	switch {
	case errors.Is(err, ErrNotFound):
		httpx.Error(w, http.StatusNotFound, "kode undangan tidak ditemukan")
	case errors.Is(err, ErrCompetitionOver):
		httpx.Error(w, http.StatusForbidden, "kompetisi sudah berakhir")
	case err != nil:
		httpx.Error(w, http.StatusInternalServerError, "gagal mengikuti kompetisi")
	default:
		httpx.JSON(w, http.StatusOK, map[string]string{"slug": slug})
	}
}

func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	h.respond(w, r, r.PathValue("slug"), http.StatusOK)
}

func (h *Handler) respond(w http.ResponseWriter, r *http.Request, slug string, status int) {
	c, ok := h.load(w, r, slug, true)
	if ok {
		h.award(r, c)
		httpx.JSON(w, status, c)
	}
}

// award memberi XP hadiah begitu kompetisi selesai (idempoten, cukup dicatat bila gagal).
func (h *Handler) award(r *http.Request, c *Competition) {
	if err := h.Repo.AwardPrizes(r.Context(), c); err != nil {
		log.Printf("hadiah kompetisi %s: %v", c.Slug, err)
	}
}

// load mengambil kompetisi yang boleh dilihat user. Respons error dikirim di sini.
func (h *Handler) load(w http.ResponseWriter, r *http.Request, slug string, withProblems bool) (*Competition, bool) {
	c, err := h.Repo.BySlug(r.Context(), slug, auth.UserID(r.Context()), withProblems)
	if errors.Is(err, ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "kompetisi tidak ditemukan")
		return nil, false
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil kompetisi")
		return nil, false
	}
	return c, true
}

func (h *Handler) Join(w http.ResponseWriter, r *http.Request) {
	c, ok := h.load(w, r, r.PathValue("slug"), false)
	if !ok {
		return
	}
	if c.State == StateFinished || c.State == StateCancelled {
		httpx.Error(w, http.StatusForbidden, closedMsg(c))
		return
	}
	if err := h.Repo.Join(r.Context(), c.ID, auth.UserID(r.Context())); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengikuti kompetisi")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"joined": true})
}

func (h *Handler) Leaderboard(w http.ResponseWriter, r *http.Request) {
	c, ok := h.load(w, r, r.PathValue("slug"), false)
	if !ok {
		return
	}
	limit := 100
	if v, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && v > 0 {
		limit = min(v, 100)
	}
	h.award(r, c)
	top, me, frozen, err := h.Repo.Leaderboard(r.Context(), c, auth.UserID(r.Context()), limit)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil leaderboard")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"state":     c.State,
		"frozen":    frozen,
		"freeze_at": c.FreezeAt,
		"ends_at":   c.EndsAt,
		"entries":   top,
		"me":        me,
		"prizes":    c.Prizes,
	})
}

// problem mengambil kompetisi + soal + seluruh test case-nya. Soal hanya bisa
// diakses setelah kompetisi dimulai.
func (h *Handler) problem(w http.ResponseWriter, r *http.Request) (*Competition, *Problem, []learning.TestCase, bool) {
	c, ok := h.load(w, r, r.PathValue("slug"), false)
	if !ok {
		return nil, nil, nil, false
	}
	if c.State == StateUpcoming {
		httpx.Error(w, http.StatusForbidden, "kompetisi belum dimulai")
		return nil, nil, nil, false
	}
	if c.State == StateCancelled {
		httpx.Error(w, http.StatusForbidden, closedMsg(c))
		return nil, nil, nil, false
	}
	p, err := h.Repo.ProblemByLabel(r.Context(), c.ID, r.PathValue("label"))
	if errors.Is(err, ErrNoProblem) {
		httpx.Error(w, http.StatusNotFound, "soal tidak ditemukan")
		return nil, nil, nil, false
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil soal")
		return nil, nil, nil, false
	}
	tests, err := h.Learning.TestCases(r.Context(), p.ExerciseID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal mengambil test case")
		return nil, nil, nil, false
	}
	if len(tests) == 0 {
		httpx.Error(w, http.StatusConflict, "soal ini belum punya test case")
		return nil, nil, nil, false
	}
	return c, p, tests, true
}

// Run = "Jalankan Kode" (boleh juga setelah kompetisi selesai, untuk latihan).
func (h *Handler) Run(w http.ResponseWriter, r *http.Request) {
	req, ok := learning.DecodeCode(w, r)
	if !ok {
		return
	}
	_, _, tests, ok := h.problem(w, r)
	if !ok {
		return
	}
	resp, err := h.Judge.RunSample(r.Context(), req.Code, req.Stdin, tests)
	if err != nil {
		learning.WriteRunError(w, err)
		return
	}
	httpx.JSON(w, http.StatusOK, resp)
}

// Submit = "Submit Jawaban Final": hanya diterima selama kompetisi berlangsung.
func (h *Handler) Submit(w http.ResponseWriter, r *http.Request) {
	req, ok := learning.DecodeCode(w, r)
	if !ok {
		return
	}
	c, p, tests, ok := h.problem(w, r)
	if !ok {
		return
	}
	if c.State == StateFinished {
		httpx.Error(w, http.StatusForbidden, "kompetisi sudah berakhir")
		return
	}
	res, err := h.Judge.Grade(r.Context(), req.Code, tests)
	if err != nil {
		learning.WriteRunError(w, err)
		return
	}
	if err := h.Repo.SaveSubmission(r.Context(), auth.UserID(r.Context()), c, p.ID, req.Code, res); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "gagal menyimpan submission")
		return
	}
	httpx.JSON(w, http.StatusOK, res)
}

func closedMsg(c *Competition) string {
	if c.State == StateCancelled {
		return "kompetisi ini sudah dibatalkan pembuatnya"
	}
	return "kompetisi sudah berakhir"
}

/* ---------- Kelola (edit & hapus): hanya admin pembuat ---------- */

// manageError menulis respons untuk error Update/Delete/EditData.
func manageError(w http.ResponseWriter, err error, what string) {
	var verr *ValidationError
	switch {
	case errors.As(err, &verr):
		httpx.Error(w, http.StatusBadRequest, verr.Msg)
	case errors.Is(err, ErrNotFound):
		httpx.Error(w, http.StatusNotFound, "kompetisi tidak ditemukan")
	case errors.Is(err, ErrNotOwner):
		httpx.Error(w, http.StatusForbidden, err.Error())
	case errors.Is(err, ErrLocked), errors.Is(err, ErrStarted):
		httpx.Error(w, http.StatusConflict, err.Error())
	case errors.Is(err, context.DeadlineExceeded):
		httpx.Error(w, http.StatusGatewayTimeout, "menghitung output soal terlalu lama, kurangi jumlah test")
	default:
		log.Printf("%s kompetisi: %v", what, err)
		httpx.Error(w, http.StatusInternalServerError, "gagal "+what+" kompetisi")
	}
}

// EditData = isi form edit kompetisi.
func (h *Handler) EditData(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdmin(w, r) {
		return
	}
	d, err := h.Repo.EditData(r.Context(), r.PathValue("slug"), auth.UserID(r.Context()))
	if err != nil {
		manageError(w, err, "mengambil")
		return
	}
	httpx.JSON(w, http.StatusOK, d)
}

func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdmin(w, r) {
		return
	}
	var in NewCompetition
	if err := httpx.Decode(w, r, &in); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	slug := r.PathValue("slug")
	if err := h.Repo.Update(r.Context(), h.Judge, slug, auth.UserID(r.Context()), in); err != nil {
		manageError(w, err, "menyimpan")
		return
	}
	h.respond(w, r, slug, http.StatusOK)
}

// Delete: tanpa submission -> dihapus permanen; sudah ada submission -> dibatalkan.
func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdmin(w, r) {
		return
	}
	cancelled, err := h.Repo.Delete(r.Context(), r.PathValue("slug"), auth.UserID(r.Context()))
	if err != nil {
		manageError(w, err, "menghapus")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"deleted": !cancelled, "cancelled": cancelled})
}

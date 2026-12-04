package profile

import (
	"errors"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"

	"pyventure/internal/auth"
	"pyventure/internal/httpx"
)

type Handler struct{ Repo *Repo }

func (h *Handler) Routes(mux *http.ServeMux, protect func(http.Handler) http.Handler) {
	p := func(f http.HandlerFunc) http.Handler { return protect(f) }

	// Pengaturan profil sendiri
	mux.Handle("GET /api/me/profile", p(h.me))
	mux.Handle("PUT /api/me/profile", p(h.update))
	mux.Handle("PUT /api/me/password", p(h.changePassword))
	mux.Handle("PUT /api/me/media/{kind}", p(h.uploadMedia))
	mux.Handle("DELETE /api/me/media/{kind}", p(h.deleteMedia))

	// Profil orang lain & pencarian
	mux.Handle("GET /api/users", p(h.search))
	mux.Handle("GET /api/users/{username}", p(h.user))

	// Pertemanan
	mux.Handle("GET /api/friends", p(h.friends))
	mux.Handle("POST /api/friends/{username}", p(h.addFriend))
	mux.Handle("POST /api/friends/{username}/accept", p(h.acceptFriend))
	mux.Handle("DELETE /api/friends/{username}", p(h.removeFriend))

	// Gambar avatar/banner: publik supaya bisa dipakai langsung di <img src>.
	// URL memuat ?v=<waktu ubah>, jadi aman di-cache lama.
	mux.HandleFunc("GET /api/media/{id}/{kind}", h.media)
}

func (h *Handler) serverError(w http.ResponseWriter, what string, err error) {
	log.Printf("profile: %s: %v", what, err)
	httpx.Error(w, http.StatusInternalServerError, "gagal "+what)
}

func (h *Handler) me(w http.ResponseWriter, r *http.Request) {
	id := auth.UserID(r.Context())
	p, err := h.Repo.Get(r.Context(), id, id)
	if err != nil {
		h.serverError(w, "mengambil profil", err)
		return
	}
	httpx.JSON(w, http.StatusOK, p)
}

func (h *Handler) update(w http.ResponseWriter, r *http.Request) {
	var u Update
	if err := httpx.Decode(w, r, &u); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	if err := u.Normalize(); err != nil {
		httpx.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	id := auth.UserID(r.Context())
	err := h.Repo.Update(r.Context(), id, u)
	if errors.Is(err, ErrUsernameTaken) {
		httpx.Error(w, http.StatusConflict, err.Error())
		return
	}
	if err != nil {
		h.serverError(w, "menyimpan profil", err)
		return
	}
	h.me(w, r)
}

func (h *Handler) changePassword(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Current string `json:"current_password"`
		New     string `json:"new_password"`
	}
	if err := httpx.Decode(w, r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	if n := len(req.New); n < 8 || n > 72 {
		httpx.Error(w, http.StatusBadRequest, "sandi baru harus 8-72 karakter")
		return
	}
	id := auth.UserID(r.Context())
	hash, err := h.Repo.PasswordHash(r.Context(), id)
	if err != nil {
		h.serverError(w, "mengganti sandi", err)
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Current)) != nil {
		httpx.Error(w, http.StatusBadRequest, "sandi saat ini salah")
		return
	}
	if req.Current == req.New {
		httpx.Error(w, http.StatusBadRequest, "sandi baru harus berbeda dari sandi saat ini")
		return
	}
	newHash, err := bcrypt.GenerateFromPassword([]byte(req.New), bcrypt.DefaultCost)
	if err != nil {
		h.serverError(w, "mengganti sandi", err)
		return
	}
	if err := h.Repo.SetPasswordHash(r.Context(), id, string(newHash)); err != nil {
		h.serverError(w, "mengganti sandi", err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func mediaLimit(kind string) (int64, bool) {
	switch kind {
	case "avatar":
		return maxAvatarBytes, true
	case "banner":
		return maxBannerBytes, true
	}
	return 0, false
}

// uploadMedia: body = byte gambar mentah (PNG/JPEG/WebP).
func (h *Handler) uploadMedia(w http.ResponseWriter, r *http.Request) {
	kind := r.PathValue("kind")
	limit, ok := mediaLimit(kind)
	if !ok {
		httpx.Error(w, http.StatusNotFound, "jenis gambar tidak dikenal")
		return
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
	if err != nil {
		httpx.Error(w, http.StatusRequestEntityTooLarge,
			"gambar terlalu besar (maks "+strconv.FormatInt(limit>>10, 10)+" KB)")
		return
	}
	ct, ok := imageType(data)
	if !ok {
		httpx.Error(w, http.StatusUnsupportedMediaType, "format gambar harus PNG, JPEG, atau WebP")
		return
	}
	id := auth.UserID(r.Context())
	if err := h.Repo.SaveMedia(r.Context(), id, kind, ct, data); err != nil {
		h.serverError(w, "menyimpan gambar", err)
		return
	}
	h.me(w, r)
}

func (h *Handler) deleteMedia(w http.ResponseWriter, r *http.Request) {
	kind := r.PathValue("kind")
	if _, ok := mediaLimit(kind); !ok {
		httpx.Error(w, http.StatusNotFound, "jenis gambar tidak dikenal")
		return
	}
	if err := h.Repo.DeleteMedia(r.Context(), auth.UserID(r.Context()), kind); err != nil {
		h.serverError(w, "menghapus gambar", err)
		return
	}
	h.me(w, r)
}

func (h *Handler) media(w http.ResponseWriter, r *http.Request) {
	kind := r.PathValue("kind")
	id := r.PathValue("id")
	if _, ok := mediaLimit(kind); !ok || !isUUID(id) {
		http.NotFound(w, r)
		return
	}
	ct, data, at, err := h.Repo.Media(r.Context(), id, kind)
	if errors.Is(err, ErrNotFound) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		log.Printf("profile: media: %v", err)
		http.Error(w, "gagal mengambil gambar", http.StatusInternalServerError)
		return
	}
	hd := w.Header()
	hd.Set("Content-Type", ct)
	hd.Set("X-Content-Type-Options", "nosniff")
	hd.Set("Content-Security-Policy", "default-src 'none'")
	hd.Set("Cache-Control", "public, max-age=604800, immutable")
	hd.Set("Last-Modified", at.UTC().Format(http.TimeFormat))
	w.Write(data)
}

/* ---------- Profil publik & pencarian ---------- */

// target mengambil id user dari {username} di URL; menulis 404 bila tidak ada.
func (h *Handler) target(w http.ResponseWriter, r *http.Request) (string, bool) {
	id, err := h.Repo.UserID(r.Context(), r.PathValue("username"))
	if errors.Is(err, ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "user tidak ditemukan")
		return "", false
	}
	if err != nil {
		h.serverError(w, "mencari user", err)
		return "", false
	}
	return id, true
}

func (h *Handler) user(w http.ResponseWriter, r *http.Request) {
	target, ok := h.target(w, r)
	if !ok {
		return
	}
	p, err := h.Repo.Get(r.Context(), auth.UserID(r.Context()), target)
	if errors.Is(err, ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "user tidak ditemukan")
		return
	}
	if err != nil {
		h.serverError(w, "mengambil profil", err)
		return
	}
	httpx.JSON(w, http.StatusOK, p)
}

func (h *Handler) search(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if utf8.RuneCountInString(q) < 2 {
		httpx.JSON(w, http.StatusOK, []Card{})
		return
	}
	if utf8.RuneCountInString(q) > 40 {
		q = string([]rune(q)[:40])
	}
	cards, err := h.Repo.Search(r.Context(), auth.UserID(r.Context()), q)
	if err != nil {
		h.serverError(w, "mencari user", err)
		return
	}
	httpx.JSON(w, http.StatusOK, cards)
}

/* ---------- Pertemanan ---------- */

func (h *Handler) friends(w http.ResponseWriter, r *http.Request) {
	cards, err := h.Repo.Friends(r.Context(), auth.UserID(r.Context()))
	if err != nil {
		h.serverError(w, "mengambil daftar teman", err)
		return
	}
	out := map[string][]Card{"friends": {}, "incoming": {}, "outgoing": {}}
	for _, c := range cards {
		out[c.Relation] = append(out[c.Relation], c)
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (h *Handler) addFriend(w http.ResponseWriter, r *http.Request) {
	target, ok := h.target(w, r)
	if !ok {
		return
	}
	rel, err := h.Repo.AddFriend(r.Context(), auth.UserID(r.Context()), target)
	switch {
	case errors.Is(err, ErrSelf):
		httpx.Error(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, ErrTooMany):
		httpx.Error(w, http.StatusTooManyRequests, err.Error())
	case err != nil:
		h.serverError(w, "mengirim permintaan pertemanan", err)
	default:
		httpx.JSON(w, http.StatusOK, map[string]string{"relation": rel})
	}
}

func (h *Handler) acceptFriend(w http.ResponseWriter, r *http.Request) {
	target, ok := h.target(w, r)
	if !ok {
		return
	}
	accepted, err := h.Repo.AcceptFriend(r.Context(), auth.UserID(r.Context()), target)
	if err != nil {
		h.serverError(w, "menerima permintaan pertemanan", err)
		return
	}
	if !accepted {
		httpx.Error(w, http.StatusNotFound, "tidak ada permintaan pertemanan dari user ini")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"relation": RelFriends})
}

func (h *Handler) removeFriend(w http.ResponseWriter, r *http.Request) {
	target, ok := h.target(w, r)
	if !ok {
		return
	}
	if err := h.Repo.RemoveFriend(r.Context(), auth.UserID(r.Context()), target); err != nil {
		h.serverError(w, "menghapus pertemanan", err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"relation": RelNone})
}

// isUUID: format 8-4-4-4-12 heksadesimal (supaya id sembarang tidak sampai ke database).
func isUUID(s string) bool {
	if len(s) != 36 {
		return false
	}
	for i, c := range s {
		switch i {
		case 8, 13, 18, 23:
			if c != '-' {
				return false
			}
		default:
			if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f' || c >= 'A' && c <= 'F') {
				return false
			}
		}
	}
	return true
}

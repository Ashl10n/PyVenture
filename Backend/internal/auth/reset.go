package auth

import (
	"crypto/hmac"
	"database/sql"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"

	"pyventure/internal/httpx"
	"pyventure/internal/ratelimit"
)

// Lupa sandi: kode 6 digit ke email (tabel password_resets, migrasi 016), lalu
// kode + sandi baru -> sandi diganti dan user langsung login. Aturannya sama
// dengan verifikasi email: kode 10 menit, 5x salah tebak, jeda kirim 60 detik.

// resetPerEmail: batas permintaan kode reset per email (3 sekaligus, lalu 1 per jam).
var resetPerEmail = ratelimit.New(3, time.Hour)

// Kode reset di-HMAC dengan awalan berbeda dari kode verifikasi, jadi kode yang
// satu tidak pernah berlaku sebagai yang lain.
func (s *Service) hashResetCode(profileID, code string) string {
	return s.hashCode(profileID, "reset:"+code)
}

// Forgot: POST /api/auth/forgot  {"email": "..."}
// Jawaban selalu sama untuk email terdaftar / tidak (anti-enumerasi).
func (s *Service) Forgot(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email string `json:"email"`
	}
	if err := httpx.Decode(w, r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if ok, _ := resetPerEmail.Allow(email); !ok {
		httpx.Error(w, http.StatusTooManyRequests, "terlalu sering meminta kode, coba lagi nanti")
		return
	}
	done := func() {
		httpx.JSON(w, http.StatusOK, map[string]string{
			"message": "jika email terdaftar, kode reset sandi sudah dikirim",
		})
	}

	var id string
	err := s.DB.QueryRowContext(r.Context(), `SELECT id FROM profiles WHERE email = $1`, email).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		done()
		return
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}

	var tooSoon bool
	err = s.DB.QueryRowContext(r.Context(),
		`SELECT last_sent_at > now() - interval '60 seconds' FROM password_resets WHERE profile_id = $1`, id,
	).Scan(&tooSoon)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	if tooSoon {
		httpx.Error(w, http.StatusTooManyRequests, "tunggu sebentar sebelum meminta kode lagi")
		return
	}

	code, err := newCode()
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	_, err = s.DB.ExecContext(r.Context(),
		`INSERT INTO password_resets (profile_id, code_hash, expires_at, attempts, last_sent_at)
		 VALUES ($1, $2, now() + interval '10 minutes', 0, now())
		 ON CONFLICT (profile_id) DO UPDATE
		 SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at,
		     attempts = 0, last_sent_at = now()`,
		id, s.hashResetCode(id, code))
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	msg := codeEmail(email, code, "Kode reset sandi PyVenture: "+code,
		"Seseorang (semoga kamu) meminta reset sandi akun PyVenture. Kodenya:",
		"Jika kamu tidak meminta reset sandi, abaikan email ini; sandimu tidak berubah.")
	if err := s.Mail.Send(msg); err != nil {
		log.Printf("kirim kode reset sandi gagal: %v", err)
		httpx.Error(w, http.StatusInternalServerError, "gagal mengirim email, coba lagi nanti")
		return
	}
	done()
}

// Reset: POST /api/auth/reset  {"email": "...", "code": "123456", "password": "..."}
// Kode benar -> sandi diganti, email dianggap terverifikasi (pemilik email
// terbukti), lalu user langsung login.
func (s *Service) Reset(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Code     string `json:"code"`
		Password string `json:"password"`
	}
	if err := httpx.Decode(w, r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "body JSON tidak valid")
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	code := strings.TrimSpace(req.Code)
	if !isSixDigits(code) {
		httpx.Error(w, http.StatusBadRequest, "kode harus 6 digit angka")
		return
	}
	if n := len(req.Password); n < 8 || n > 72 {
		httpx.Error(w, http.StatusBadRequest, "password harus 8-72 karakter")
		return
	}

	const invalid = "kode salah atau kedaluwarsa"
	var u User
	err := s.DB.QueryRowContext(r.Context(),
		`SELECT id, username, email FROM profiles WHERE email = $1`, email,
	).Scan(&u.ID, &u.Username, &u.Email)
	if errors.Is(err, sql.ErrNoRows) {
		httpx.Error(w, http.StatusBadRequest, invalid)
		return
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}

	// Hitung percobaan dulu (atomik), baru bandingkan kode (sama seperti Verify).
	var hash string
	var notExpired bool
	err = s.DB.QueryRowContext(r.Context(),
		`UPDATE password_resets SET attempts = attempts + 1
		 WHERE profile_id = $1 AND attempts < $2
		 RETURNING code_hash, expires_at > now()`, u.ID, maxAttempts,
	).Scan(&hash, &notExpired)
	if errors.Is(err, sql.ErrNoRows) {
		httpx.Error(w, http.StatusBadRequest, "kode tidak berlaku, minta kode baru")
		return
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	if !notExpired || !hmac.Equal([]byte(hash), []byte(s.hashResetCode(u.ID, code))) {
		httpx.Error(w, http.StatusBadRequest, invalid)
		return
	}

	newHash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	tx, err := s.DB.BeginTx(r.Context(), nil)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	defer tx.Rollback()
	_, err = tx.ExecContext(r.Context(),
		`UPDATE profiles SET password_hash = $2, email_verified_at = COALESCE(email_verified_at, now())
		 WHERE id = $1`, u.ID, string(newHash))
	if err == nil {
		_, err = tx.ExecContext(r.Context(), `DELETE FROM password_resets WHERE profile_id = $1`, u.ID)
	}
	if err == nil {
		_, err = tx.ExecContext(r.Context(), `DELETE FROM email_verifications WHERE profile_id = $1`, u.ID)
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	if err := tx.Commit(); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "terjadi kesalahan server")
		return
	}
	s.respondWithToken(w, http.StatusOK, u)
}

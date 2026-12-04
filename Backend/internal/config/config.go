// Package config membaca konfigurasi dari environment variable.
package config

import (
	"errors"
	"fmt"
	"net/url"
	"os"
	"runtime"
	"strconv"
	"strings"
	"time"

	"pyventure/internal/mailer"
)

type Config struct {
	Env           string // "development" (default) atau "production"
	Port          string
	DatabaseURL   string
	JWTSecret     string
	CORSOrigins   []string
	PythonBin     string
	RunTimeout    time.Duration
	MaxConcurrent int
	RunMemoryMB   int    // batas memori per eksekusi kode user
	MailProvider  string // console | brevo | smtp (detail env dibaca package mailer)

	// ClientIPHeader: header berisi IP asli klien dari proxy tepercaya (untuk rate
	// limit). Di Render: True-Client-IP (diisi Cloudflare); X-Forwarded-For TIDAK
	// dipakai karena bisa dipalsukan klien. Kosong = alamat koneksi langsung.
	ClientIPHeader string
	// AdminEmails: email yang boleh membuat kompetisi (huruf kecil).
	AdminEmails []string
}

func (c Config) IsProduction() bool { return c.Env == "production" }

// Placeholder dari .env.example; tidak boleh dipakai di production.
const exampleJWTSecret = "ganti-dengan-string-acak-panjang"

func Load() (Config, error) {
	c := Config{
		Env:           strings.ToLower(get("APP_ENV", "development")),
		Port:          get("PORT", "8080"),
		DatabaseURL:   os.Getenv("DATABASE_URL"),
		JWTSecret:     os.Getenv("JWT_SECRET"),
		CORSOrigins:   splitList(get("CORS_ORIGIN", "http://localhost:5173")),
		PythonBin:     get("PYTHON_BIN", defaultPython()),
		RunTimeout:    time.Duration(getInt("RUN_TIMEOUT_SECONDS", 3)) * time.Second,
		MaxConcurrent: getInt("MAX_CONCURRENT_RUNS", 2),
		// 128 MB x MAX_CONCURRENT_RUNS + server Go harus muat di RAM instance
		// (Render free = 512 MB).
		RunMemoryMB:  getInt("RUN_MEMORY_MB", 128),
		MailProvider: mailer.Provider(),
		AdminEmails:  lowerList(os.Getenv("ADMIN_EMAILS")),
	}
	c.ClientIPHeader = os.Getenv("CLIENT_IP_HEADER")
	if c.ClientIPHeader == "" && c.IsProduction() {
		c.ClientIPHeader = "True-Client-IP"
	}
	if c.ClientIPHeader == "-" { // eksplisit: pakai alamat koneksi
		c.ClientIPHeader = ""
	}
	return c, c.validate()
}

func (c Config) validate() error {
	if c.Env != "development" && c.Env != "production" {
		return fmt.Errorf("APP_ENV harus development atau production, bukan %q", c.Env)
	}
	if c.DatabaseURL == "" {
		return errors.New("DATABASE_URL wajib diisi")
	}
	if len(c.JWTSecret) < 16 {
		return errors.New("JWT_SECRET wajib diisi (minimal 16 karakter)")
	}
	if len(c.CORSOrigins) == 0 {
		return errors.New("CORS_ORIGIN wajib diisi")
	}
	if c.IsProduction() {
		return c.validateProduction()
	}
	return nil
}

// validateProduction menolak start jika konfigurasi masih bernuansa dev.
func (c Config) validateProduction() error {
	var errs []error
	if len(c.JWTSecret) < 32 || c.JWTSecret == exampleJWTSecret {
		errs = append(errs, errors.New("JWT_SECRET production minimal 32 karakter acak (buat: openssl rand -hex 32)"))
	}
	for _, o := range c.CORSOrigins {
		u, err := url.Parse(o)
		switch {
		case err != nil || u.Host == "":
			errs = append(errs, fmt.Errorf("CORS_ORIGIN %q bukan URL yang valid", o))
		case u.Scheme != "https":
			errs = append(errs, fmt.Errorf("CORS_ORIGIN %q harus https di production", o))
		case isLocalHost(u.Hostname()):
			errs = append(errs, fmt.Errorf("CORS_ORIGIN %q masih localhost", o))
		}
	}
	if strings.Contains(c.DatabaseURL, "sslmode=disable") {
		errs = append(errs, errors.New("DATABASE_URL tidak boleh sslmode=disable di production"))
	}
	if c.MailProvider == "console" {
		errs = append(errs, errors.New("MAIL_PROVIDER production harus brevo atau smtp (console tidak mengirim kode verifikasi ke user)"))
	}
	if len(errs) > 0 {
		return fmt.Errorf("konfigurasi production tidak aman:\n- %w", joinLines(errs))
	}
	return nil
}

func isLocalHost(h string) bool {
	return h == "localhost" || h == "127.0.0.1" || h == "::1" || h == "0.0.0.0"
}

func joinLines(errs []error) error {
	parts := make([]string, len(errs))
	for i, e := range errs {
		parts[i] = e.Error()
	}
	return errors.New(strings.Join(parts, "\n- "))
}

// splitList memecah "a, b,c" menjadi ["a","b","c"] dan menormalkan tiap origin:
// tanda kutip dibuang, dan path/query dibuang (header Origin dari browser hanya
// skema + host, mis. "https://app.vercel.app", tanpa "/" atau "/register").
func splitList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		p = strings.Trim(strings.TrimSpace(p), `"'`)
		if u, err := url.Parse(p); err == nil && u.Scheme != "" && u.Host != "" {
			p = u.Scheme + "://" + u.Host
		}
		if p = strings.TrimRight(p, "/"); p != "" {
			out = append(out, p)
		}
	}
	return out
}

func lowerList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.ToLower(strings.TrimSpace(p)); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// IsAdmin: email termasuk ADMIN_EMAILS.
func (c Config) IsAdmin(email string) bool {
	email = strings.ToLower(strings.TrimSpace(email))
	for _, a := range c.AdminEmails {
		if a == email {
			return true
		}
	}
	return false
}

func get(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func getInt(key string, def int) int {
	if v, err := strconv.Atoi(os.Getenv(key)); err == nil && v > 0 {
		return v
	}
	return def
}

// Di Windows perintahnya biasanya `python` (bukan `python3`).
func defaultPython() string {
	if runtime.GOOS == "windows" {
		return "python"
	}
	return "python3"
}

package main

import (
	"compress/gzip"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"runtime/debug"
	"strconv"
	"strings"
	"sync"
	"time"

	"pyventure/internal/httpx"
	"pyventure/internal/ratelimit"
)

// cors hanya memantulkan header Origin jika ada di daftar yang diizinkan,
// sehingga beberapa frontend (mis. domain utama + preview) bisa dilayani.
func cors(origins []string, next http.Handler) http.Handler {
	allowed := make(map[string]bool, len(origins))
	for _, o := range origins {
		allowed[o] = true
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")
		if o := r.Header.Get("Origin"); allowed[o] {
			w.Header().Set("Access-Control-Allow-Origin", o)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			// Hasil preflight di-cache browser 10 menit: tidak perlu OPTIONS sebelum tiap request.
			w.Header().Set("Access-Control-Max-Age", "600")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// gzipMinSize: respons lebih kecil dari ini dikirim apa adanya (gzip tidak sepadan).
const gzipMinSize = 1024

var gzipPool = sync.Pool{New: func() any {
	w, _ := gzip.NewWriterLevel(io.Discard, gzip.DefaultCompression)
	return w
}}

// compress mengompres respons dengan gzip bila klien mendukungnya. Materi modul
// (Markdown) dan leaderboard jadi jauh lebih kecil di jaringan.
func compress(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Accept-Encoding")
		if r.Method == http.MethodHead || !strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			next.ServeHTTP(w, r)
			return
		}
		gw := &gzipResponse{ResponseWriter: w}
		defer gw.close()
		next.ServeHTTP(gw, r)
	})
}

// gzipResponse menampung awal respons; begitu melewati gzipMinSize baru
// beralih ke gzip. Respons kecil dikirim tanpa kompresi.
type gzipResponse struct {
	http.ResponseWriter
	status int
	buf    []byte
	gz     *gzip.Writer
	plain  bool // sudah diputuskan tanpa gzip
}

func (g *gzipResponse) WriteHeader(code int) {
	if g.status == 0 {
		g.status = code
	}
}

func (g *gzipResponse) Write(p []byte) (int, error) {
	switch {
	case g.gz != nil:
		return g.gz.Write(p)
	case g.plain:
		return g.ResponseWriter.Write(p)
	}
	g.buf = append(g.buf, p...)
	if len(g.buf) < gzipMinSize {
		return len(p), nil
	}
	h := g.ResponseWriter.Header()
	if h.Get("Content-Encoding") != "" { // sudah dikodekan handler: kirim apa adanya
		g.flushPlain()
		return len(p), nil
	}
	h.Set("Content-Encoding", "gzip")
	h.Del("Content-Length")
	g.ResponseWriter.WriteHeader(g.statusCode())
	g.gz = gzipPool.Get().(*gzip.Writer)
	g.gz.Reset(g.ResponseWriter)
	if _, err := g.gz.Write(g.buf); err != nil {
		return 0, err
	}
	g.buf = nil
	return len(p), nil
}

func (g *gzipResponse) statusCode() int {
	if g.status == 0 {
		return http.StatusOK
	}
	return g.status
}

func (g *gzipResponse) flushPlain() {
	g.plain = true
	g.ResponseWriter.WriteHeader(g.statusCode())
	if len(g.buf) > 0 {
		g.ResponseWriter.Write(g.buf)
	}
	g.buf = nil
}

func (g *gzipResponse) close() {
	if g.gz != nil {
		g.gz.Close()
		gzipPool.Put(g.gz)
		return
	}
	if !g.plain && (g.status != 0 || len(g.buf) > 0) {
		g.flushPlain()
	}
}

func logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/healthz" { // dipanggil health check platform tiap beberapa detik
			next.ServeHTTP(w, r)
			return
		}
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(sw, r)
		log.Printf("%s %s %d (%s)", r.Method, r.URL.Path, sw.status, time.Since(start).Round(time.Millisecond))
	})
}

// recoverPanic menangkap panic di handler supaya klien mendapat JSON 500
// (bukan koneksi terputus) dan stack trace tercatat di log.
func recoverPanic(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		defer func() {
			v := recover()
			if v == nil {
				return
			}
			if v == http.ErrAbortHandler { // sengaja dihentikan: biarkan net/http menanganinya
				panic(v)
			}
			log.Printf("PANIC %s %s: %v\n%s", r.Method, r.URL.Path, v, debug.Stack())
			if !sw.wroteHeader { // header belum terkirim: masih bisa membalas 500
				httpx.Error(sw, http.StatusInternalServerError, "Server sedang bermasalah. Coba lagi sebentar lagi.")
			}
		}()
		next.ServeHTTP(sw, r)
	})
}

// statusWriter mencatat status code respons untuk log.
type statusWriter struct {
	http.ResponseWriter
	status      int
	wroteHeader bool
}

func (s *statusWriter) WriteHeader(code int) {
	if !s.wroteHeader {
		s.status, s.wroteHeader = code, true
	}
	s.ResponseWriter.WriteHeader(code)
}

// Write tanpa WriteHeader berarti status 200 sudah terkirim.
func (s *statusWriter) Write(p []byte) (int, error) {
	s.wroteHeader = true
	return s.ResponseWriter.Write(p)
}

// rateRule: batas request untuk endpoint yang cocok. Kunci bucket = user (header
// Authorization) bila byUser dan ada token, selain itu IP klien.
type rateRule struct {
	name    string
	match   func(r *http.Request) bool
	limiter *ratelimit.Limiter
	byUser  bool
}

func post(path string) func(*http.Request) bool {
	return func(r *http.Request) bool { return r.Method == http.MethodPost && r.URL.Path == path }
}

// codeExec: endpoint yang menjalankan kode user (.../run, .../submit, buat & edit kompetisi).
func codeExec(r *http.Request) bool {
	p := r.URL.Path
	if r.Method == http.MethodPut && strings.HasPrefix(p, "/api/competitions/") {
		return true // edit kompetisi juga menjalankan solusi referensi soal buatan sendiri
	}
	return r.Method == http.MethodPost && strings.HasPrefix(p, "/api/") &&
		(strings.HasSuffix(p, "/run") || strings.HasSuffix(p, "/submit") || p == "/api/competitions")
}

// defaultRateRules: login/daftar dibatasi karena bcrypt berat dan tiap daftar
// mengirim email (kuota Brevo); verifikasi supaya kode 6 digit tidak bisa
// ditebak beramai-ramai; run/submit supaya satu user tidak memonopoli runner.
// Aturan terakhir = batas umum semua API (anti flood).
func defaultRateRules() []rateRule {
	return []rateRule{
		{"login", post("/api/auth/login"), ratelimit.New(10, 6*time.Second), false},
		{"register", post("/api/auth/register"), ratelimit.New(5, 2*time.Minute), false},
		{"verify", post("/api/auth/verify"), ratelimit.New(10, 30*time.Second), false},
		{"resend", post("/api/auth/resend"), ratelimit.New(3, time.Minute), false},
		{"forgot", post("/api/auth/forgot"), ratelimit.New(3, time.Minute), false},
		{"reset", post("/api/auth/reset"), ratelimit.New(10, 30*time.Second), false},
		{"password", func(r *http.Request) bool {
			return r.Method == http.MethodPut && r.URL.Path == "/api/me/password"
		}, ratelimit.New(5, 30*time.Second), true},
		{"code", codeExec, ratelimit.New(15, 4*time.Second), true},
		{"api", func(r *http.Request) bool { return strings.HasPrefix(r.URL.Path, "/api/") },
			ratelimit.New(120, 250*time.Millisecond), false},
	}
}

// rateLimit menerapkan aturan pertama yang cocok, plus aturan umum "api" untuk
// semua request /api/ (supaya endpoint khusus tidak lolos dari batas umum).
func rateLimit(rules []rateRule, ipHeader string, next http.Handler) http.Handler {
	var warnOnce sync.Once
	clientIP := func(r *http.Request) string {
		if ipHeader != "" {
			if v := strings.TrimSpace(r.Header.Get(ipHeader)); v != "" {
				return v
			}
			warnOnce.Do(func() {
				log.Printf("PERINGATAN: header %s tidak ada; rate limit memakai alamat koneksi (bisa jadi IP proxy)", ipHeader)
			})
		}
		host, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			return r.RemoteAddr
		}
		return host
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodOptions {
			next.ServeHTTP(w, r)
			return
		}
		ip := clientIP(r)
		matchedSpecific := false
		for i, rule := range rules {
			isGeneral := i == len(rules)-1
			if (!isGeneral && matchedSpecific) || !rule.match(r) {
				continue
			}
			key := "ip:" + ip
			if rule.byUser {
				if tok := r.Header.Get("Authorization"); tok != "" {
					key = "user:" + tok
				}
			}
			if ok, wait := rule.limiter.Allow(key); !ok {
				secs := int(wait/time.Second) + 1
				w.Header().Set("Retry-After", strconv.Itoa(secs))
				httpx.Error(w, http.StatusTooManyRequests,
					fmt.Sprintf("Terlalu banyak percobaan. Coba lagi dalam %d detik.", secs))
				return
			}
			matchedSpecific = matchedSpecific || !isGeneral
		}
		next.ServeHTTP(w, r)
	})
}

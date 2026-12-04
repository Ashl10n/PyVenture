package main

import (
	"compress/gzip"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCORSOnlyReflectsAllowedOrigins(t *testing.T) {
	h := cors([]string{"https://a.com", "https://b.com"}, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	for origin, want := range map[string]string{
		"https://a.com":    "https://a.com",
		"https://b.com":    "https://b.com",
		"https://evil.com": "",
		"":                 "",
	} {
		req := httptest.NewRequest(http.MethodOptions, "/api/x", nil)
		if origin != "" {
			req.Header.Set("Origin", origin)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != want {
			t.Errorf("Origin %q: Allow-Origin = %q, mau %q", origin, got, want)
		}
		if rec.Code != http.StatusNoContent {
			t.Errorf("preflight status = %d", rec.Code)
		}
	}
}

func TestCompress(t *testing.T) {
	big := strings.Repeat(`{"materi":"Python itu menyenangkan"}`, 200)
	small := `{"ok":true}`
	h := compress(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/big":
			w.WriteHeader(http.StatusCreated)
			io.WriteString(w, big[:100]) // ditulis bertahap
			io.WriteString(w, big[100:])
		case "/small":
			w.WriteHeader(http.StatusNotFound)
			io.WriteString(w, small)
		case "/empty":
			w.WriteHeader(http.StatusNoContent)
		}
	}))
	get := func(path string, gzipOK bool) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		if gzipOK {
			req.Header.Set("Accept-Encoding", "gzip, deflate, br")
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}

	rec := get("/big", true)
	if rec.Code != http.StatusCreated || rec.Header().Get("Content-Encoding") != "gzip" {
		t.Fatalf("respons besar harus gzip + status 201: %d %q", rec.Code, rec.Header().Get("Content-Encoding"))
	}
	zr, err := gzip.NewReader(rec.Body)
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(zr)
	if string(body) != big {
		t.Fatal("isi setelah gzip berbeda")
	}
	if rec.Body.Len() >= len(big) || !strings.Contains(rec.Header().Get("Vary"), "Accept-Encoding") {
		t.Fatalf("tidak terkompresi atau Vary hilang (%d byte)", rec.Body.Len())
	}

	rec = get("/small", true)
	if rec.Code != http.StatusNotFound || rec.Header().Get("Content-Encoding") != "" || rec.Body.String() != small {
		t.Fatalf("respons kecil harus apa adanya: %d %q %q", rec.Code, rec.Header().Get("Content-Encoding"), rec.Body.String())
	}

	rec = get("/big", false)
	if rec.Header().Get("Content-Encoding") != "" || rec.Body.String() != big {
		t.Fatal("klien tanpa gzip harus menerima respons asli")
	}

	if rec = get("/empty", true); rec.Code != http.StatusNoContent || rec.Body.Len() != 0 {
		t.Fatalf("204 harus tetap 204 tanpa isi: %d", rec.Code)
	}
}

func TestRateLimitLogin(t *testing.T) {
	ok := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
	h := rateLimit(defaultRateRules(), "True-Client-IP", ok)
	do := func(ip string) int {
		r := httptest.NewRequest(http.MethodPost, "/api/auth/login", nil)
		r.Header.Set("True-Client-IP", ip)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	for i := range 10 {
		if c := do("1.1.1.1"); c != http.StatusOK {
			t.Fatalf("login ke-%d: status %d, harus 200", i+1, c)
		}
	}
	if c := do("1.1.1.1"); c != http.StatusTooManyRequests {
		t.Fatalf("login ke-11 dari IP sama: status %d, harus 429", c)
	}
	if c := do("2.2.2.2"); c != http.StatusOK {
		t.Fatalf("IP lain tidak boleh ikut terblokir: status %d", c)
	}
}

func TestRateLimitCodeExecPerUser(t *testing.T) {
	ok := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
	h := rateLimit(defaultRateRules(), "", ok)
	do := func(token string) int {
		r := httptest.NewRequest(http.MethodPost, "/api/exercises/e1/submit", nil)
		r.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	for range 15 {
		do("a")
	}
	if c := do("a"); c != http.StatusTooManyRequests {
		t.Fatalf("submit ke-16 user a: status %d, harus 429", c)
	}
	if c := do("b"); c != http.StatusOK {
		t.Fatalf("user b (IP sama) tidak boleh ikut terblokir: status %d", c)
	}
}

func TestCORSPreflightMaxAge(t *testing.T) {
	h := cors([]string{"https://a.com"}, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	req := httptest.NewRequest(http.MethodOptions, "/api/x", nil)
	req.Header.Set("Origin", "https://a.com")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if got := rec.Header().Get("Access-Control-Max-Age"); got != "600" {
		t.Errorf("Access-Control-Max-Age = %q, mau 600", got)
	}
}

func TestRecoverPanicReturnsJSON500(t *testing.T) {
	h := compress(recoverPanic(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	})))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/x", nil))
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, mau 500", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), `"error"`) {
		t.Errorf("body bukan JSON error: %q", rec.Body.String())
	}
}

func TestRecoverPanicAfterWriteKeepsResponse(t *testing.T) {
	h := recoverPanic(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte("sebagian"))
		panic("boom")
	}))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/x", nil))
	if rec.Code != http.StatusOK || rec.Body.String() != "sebagian" {
		t.Errorf("respons berubah setelah panic: %d %q", rec.Code, rec.Body.String())
	}
}

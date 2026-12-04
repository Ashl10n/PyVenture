package main

import (
	"context"
	"database/sql"
	"errors"
	"log"
	"net/http"
	"os/signal"
	"strings"
	"syscall"
	"time"

	_ "github.com/lib/pq"

	"pyventure/internal/achievement"
	"pyventure/internal/auth"
	"pyventure/internal/competition"
	"pyventure/internal/config"
	"pyventure/internal/course"
	"pyventure/internal/learning"
	"pyventure/internal/mailer"
	"pyventure/internal/profile"
	"pyventure/internal/quiz"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	db, err := sql.Open("postgres", cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	// Free tier Supabase membatasi koneksi, jadi pool dibuat kecil.
	db.SetMaxOpenConns(5)
	db.SetMaxIdleConns(2)
	db.SetConnMaxLifetime(30 * time.Minute)

	pingCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	if err := db.PingContext(pingCtx); err != nil {
		log.Fatalf("tidak bisa konek ke database: %v", err)
	}
	cancel()

	mail, err := mailer.FromEnv()
	if err != nil {
		log.Fatal(err)
	}
	authSvc := &auth.Service{DB: db, Secret: []byte(cfg.JWTSecret), TTL: 72 * time.Hour, Mail: mail, AdminEmail: cfg.IsAdmin}

	runner := &learning.PythonRunner{PythonBin: cfg.PythonBin, Timeout: cfg.RunTimeout, MaxOutput: 64 << 10, MemoryMB: cfg.RunMemoryMB, Strict: cfg.IsProduction()}
	checkCtx, cancelCheck := context.WithTimeout(context.Background(), 30*time.Second)
	if err := runner.SelfCheck(checkCtx); err != nil {
		if cfg.IsProduction() {
			log.Fatal(err)
		}
		log.Printf("PERINGATAN: %v", err)
	}
	cancelCheck()
	log.Printf("APP_ENV=%s, sandbox: %s, email: %s", cfg.Env, runner.Isolation(), cfg.MailProvider)
	log.Printf("CORS diizinkan untuk: %s", strings.Join(cfg.CORSOrigins, ", "))
	if cfg.IsProduction() && len(cfg.AdminEmails) == 0 {
		log.Print("PERINGATAN: ADMIN_EMAILS kosong, tidak ada yang bisa membuat kompetisi")
	}
	judge := learning.NewJudge(runner, cfg.MaxConcurrent) // dipakai bersama Learning & Kompetisi
	learningRepo := &learning.Repo{DB: db}
	courseRepo := &course.Repo{DB: db}
	rewards := &achievement.Service{DB: db}

	learningH := &learning.Handler{Repo: learningRepo, Judge: judge, Gate: courseRepo, Rewards: rewards}
	courseH := &course.Handler{Repo: courseRepo}
	quizH := &quiz.Handler{DB: db, Stages: courseRepo, Rewards: rewards}
	competitionH := &competition.Handler{Repo: &competition.Repo{DB: db}, Learning: learningRepo, Judge: judge, IsAdmin: authSvc.IsAdmin}

	mux := http.NewServeMux()
	// Health check Railway/Render: server hidup DAN database bisa dihubungi.
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		if err := db.PingContext(ctx); err != nil {
			log.Printf("healthz: database tidak bisa dihubungi: %v", err)
			http.Error(w, "database unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Write([]byte("ok"))
	})
	mux.HandleFunc("POST /api/auth/register", authSvc.Register)
	mux.HandleFunc("POST /api/auth/login", authSvc.Login)
	mux.HandleFunc("POST /api/auth/verify", authSvc.Verify)
	mux.HandleFunc("POST /api/auth/resend", authSvc.Resend)
	mux.HandleFunc("POST /api/auth/forgot", authSvc.Forgot)
	mux.HandleFunc("POST /api/auth/reset", authSvc.Reset)
	learningH.Routes(mux, authSvc.Require)
	courseH.Routes(mux, authSvc.Require)
	quizH.Routes(mux, authSvc.Require)
	competitionH.Routes(mux, authSvc.Require)
	rewards.Routes(mux, authSvc.Require)
	(&profile.Handler{Repo: &profile.Repo{DB: db}}).Routes(mux, authSvc.Require)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           cors(cfg.CORSOrigins, logRequests(rateLimit(defaultRateRules(), cfg.ClientIPHeader, compress(recoverPanic(mux))))),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      60 * time.Second, // harus > total waktu penilaian
		IdleTimeout:       120 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	// Saat redeploy, request yang sedang dinilai (mis. submission) dibiarkan selesai
	// dulu: main menunggu Shutdown tuntas sebelum keluar.
	shutdownDone := make(chan struct{})
	go func() {
		defer close(shutdownDone)
		<-ctx.Done()
		log.Print("menerima sinyal berhenti, menyelesaikan request yang berjalan...")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
		defer cancel()
		if err := srv.Shutdown(shutdownCtx); err != nil {
			log.Printf("shutdown tidak bersih: %v", err)
		}
	}()

	log.Printf("PyVenture API berjalan di :%s", cfg.Port)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
	<-shutdownDone
}

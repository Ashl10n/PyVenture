// Package ratelimit: token bucket di memori per kunci (IP, user, email).
//
// Cukup untuk satu instance server (Render free). Jika nanti server dijalankan
// lebih dari satu instance, batas ini berlaku per instance.
package ratelimit

import (
	"sync"
	"time"
)

// Limiter mengizinkan Burst request sekaligus, lalu 1 request tiap Every.
type Limiter struct {
	Burst int
	Every time.Duration

	mu      sync.Mutex
	buckets map[string]*bucket
	calls   int
	now     func() time.Time // untuk test
}

type bucket struct {
	tokens float64
	last   time.Time
}

func New(burst int, every time.Duration) *Limiter {
	return &Limiter{Burst: burst, Every: every}
}

// Allow mengambil satu token untuk key. Jika habis, ok=false dan retryAfter =
// lama menunggu sampai token berikutnya tersedia.
func (l *Limiter) Allow(key string) (ok bool, retryAfter time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	if l.now != nil {
		now = l.now()
	}
	if l.buckets == nil {
		l.buckets = make(map[string]*bucket)
	}
	l.calls++
	if l.calls%1024 == 0 {
		l.sweep(now)
	}

	b := l.buckets[key]
	if b == nil {
		b = &bucket{tokens: float64(l.Burst), last: now}
		l.buckets[key] = b
	}
	b.tokens = min(float64(l.Burst), b.tokens+float64(now.Sub(b.last))/float64(l.Every))
	b.last = now
	if b.tokens >= 1 {
		b.tokens--
		return true, 0
	}
	return false, time.Duration((1 - b.tokens) * float64(l.Every))
}

// sweep membuang bucket yang sudah penuh lagi (tidak ada bedanya dengan bucket baru),
// supaya map tidak terus membesar oleh IP yang hanya datang sekali.
func (l *Limiter) sweep(now time.Time) {
	full := time.Duration(l.Burst) * l.Every
	for k, b := range l.buckets {
		if now.Sub(b.last) >= full {
			delete(l.buckets, k)
		}
	}
}

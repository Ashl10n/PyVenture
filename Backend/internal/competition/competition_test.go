package competition

import (
	"strings"
	"testing"
	"time"
)

func TestCutoffAt(t *testing.T) {
	ends := time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)
	freeze := freezeAt(ends, 60)

	cases := []struct {
		name       string
		state      string
		now        time.Time
		wantFrozen bool
	}{
		{"belum mulai", StateUpcoming, ends.Add(-5 * time.Hour), false},
		{"berjalan, sebelum freeze", StateRunning, ends.Add(-61 * time.Minute), false},
		{"tepat saat freeze", StateRunning, freeze, true},
		{"berjalan, masa freeze", StateRunning, ends.Add(-10 * time.Minute), true},
		{"selesai = hasil asli", StateFinished, ends.Add(time.Minute), false},
	}
	for _, c := range cases {
		cutoff, frozen := cutoffAt(c.state, c.now, freeze)
		if frozen != c.wantFrozen {
			t.Errorf("%s: frozen = %v, mau %v", c.name, frozen, c.wantFrozen)
		}
		if frozen && (cutoff == nil || !cutoff.Equal(freeze)) {
			t.Errorf("%s: cutoff = %v, mau %v", c.name, cutoff, freeze)
		}
		if !frozen && cutoff != nil {
			t.Errorf("%s: cutoff harus nil saat tidak dibekukan", c.name)
		}
	}
}

func TestFreezeMinutesFor(t *testing.T) {
	for dur, want := range map[int]int{15: 7, 60: 30, 120: 60, 24 * 60: 60} {
		if got := freezeMinutesFor(dur); got != want {
			t.Errorf("durasi %d: freeze %d, mau %d", dur, got, want)
		}
	}
}

func TestValidatePrizesMustDecrease(t *testing.T) {
	if err := validatePrizes([]NewPrize{{XP: 500}, {XP: 300}, {XP: 100}}); err != nil {
		t.Fatalf("hadiah menurun ditolak: %v", err)
	}
	for _, bad := range [][]NewPrize{
		{{XP: 300}, {XP: 300}},
		{{XP: 100}, {XP: 300}},
		{{XP: 0}},
		{{XP: maxPrizeXP + 1}},
	} {
		if err := validatePrizes(bad); err == nil {
			t.Errorf("hadiah %v seharusnya ditolak", bad)
		}
	}
}

func validInput() NewCompetition {
	return NewCompetition{
		Title:           "Lomba Python",
		Access:          "private",
		DurationMinutes: 60,
		Problems: []NewProblem{
			{ExerciseSlug: "psc-soal-1", Points: 800},
			{Points: 500, Custom: &CustomProblem{
				Title: "Luas Persegi", Description: "Hitung luas persegi dari sisi s.", Mode: "function",
				Solution: "def luas(s):\n    return s * s\n",
				Tests:    []CustomTest{{Input: "luas(2)"}, {Input: "luas(9)", Hidden: true}},
			}},
		},
		Prizes: []NewPrize{{XP: 300}, {XP: 150}},
	}
}

func TestValidateCompetition(t *testing.T) {
	now := time.Now()
	in := validInput()
	in.normalize()
	start, err := in.validate(now)
	if err != nil {
		t.Fatalf("input valid ditolak: %v", err)
	}
	if start != nil {
		t.Fatalf("tanpa starts_at harus mulai sekarang (nil), dapat %v", start)
	}

	future := now.Add(2 * time.Hour).Format(time.RFC3339)
	in.StartsAt = future
	if start, err = in.validate(now); err != nil || start == nil {
		t.Fatalf("waktu pembukaan di masa depan: start=%v err=%v", start, err)
	}

	mutations := map[string]func(*NewCompetition){
		"durasi terlalu pendek": func(c *NewCompetition) { c.DurationMinutes = 5 },
		"tanpa soal":            func(c *NewCompetition) { c.Problems = nil },
		"waktu lampau":          func(c *NewCompetition) { c.StartsAt = now.Add(-time.Hour).Format(time.RFC3339) },
		"akses salah":           func(c *NewCompetition) { c.Access = "rahasia" },
		"soal dobel":            func(c *NewCompetition) { c.Problems = append(c.Problems, NewProblem{ExerciseSlug: "psc-soal-1", Points: 800}) },
		"poin kecil":            func(c *NewCompetition) { c.Problems[0].Points = 10 },
		"custom tanpa hidden":   func(c *NewCompetition) { c.Problems[1].Custom.Tests[1].Hidden = false },
		"custom tanpa solusi":   func(c *NewCompetition) { c.Problems[1].Custom.Solution = " " },
		"bank & custom sekaligus": func(c *NewCompetition) {
			c.Problems[1].ExerciseSlug = "psc-soal-2"
		},
	}
	for name, mutate := range mutations {
		c := validInput()
		mutate(&c)
		c.normalize()
		if _, err := c.validate(now); err == nil {
			t.Errorf("%s: seharusnya ditolak", name)
		}
	}
}

func TestInviteCode(t *testing.T) {
	seen := map[string]bool{}
	for range 200 {
		code, err := newInviteCode()
		if err != nil {
			t.Fatal(err)
		}
		if len(code) != 8 || strings.ContainsAny(code, "01OIL") {
			t.Fatalf("kode undangan tidak sesuai: %q", code)
		}
		seen[code] = true
	}
	if len(seen) < 195 {
		t.Fatalf("kode undangan terlalu sering kembar: %d unik dari 200", len(seen))
	}
	if got := NormalizeInviteCode(" abcd-efgh "); got != "ABCDEFGH" {
		t.Fatalf("NormalizeInviteCode = %q", got)
	}
}

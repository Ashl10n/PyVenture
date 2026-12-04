package competition

import "testing"

func TestValidateInfo(t *testing.T) {
	ok := NewCompetition{Title: "Sprint Kelas A", Access: "public", DurationMinutes: 60}
	if err := ok.validateInfo(); err != nil {
		t.Fatalf("info valid ditolak: %v", err)
	}
	bad := []NewCompetition{
		{Title: "ab", Access: "public", DurationMinutes: 60},
		{Title: "Sprint", Access: "rahasia", DurationMinutes: 60},
		{Title: "Sprint", Access: "public", DurationMinutes: 10},
		{Title: "Sprint", Access: "public", DurationMinutes: 60, Rules: make([]string, maxRules+1)},
	}
	for i, in := range bad {
		if in.validateInfo() == nil {
			t.Errorf("kasus %d harus ditolak", i)
		}
	}
	// Saat kompetisi berjalan, soal tidak ikut divalidasi ulang (boleh kosong).
	if err := ok.validateInfo(); err != nil || len(ok.Problems) != 0 {
		t.Fatal("validateInfo tidak boleh mensyaratkan soal")
	}
}

func TestRewardNote(t *testing.T) {
	if got := rewardNote(nil); got != "" {
		t.Errorf("tanpa hadiah: %q", got)
	}
	if got := rewardNote([]NewPrize{{XP: 500}, {XP: 300}}); got != "Juara 1: 500 XP" {
		t.Errorf("rewardNote = %q", got)
	}
}

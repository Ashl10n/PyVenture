package course

import "testing"

func st(level int, state string) StageState {
	return StageState{LevelNumber: level, LevelTitle: "L", State: state}
}

func TestGroupByLevelStates(t *testing.T) {
	levels := GroupByLevel([]StageState{
		st(1, StateCompleted), st(1, StateCompleted), // level 1 selesai
		st(2, StateCompleted), st(2, StateUnlocked), // level 2 sedang berjalan
		st(3, StateLocked), // level 3 terkunci
	})
	want := []string{StateCompleted, StateUnlocked, StateLocked}
	if len(levels) != 3 {
		t.Fatalf("jumlah level = %d", len(levels))
	}
	for i, w := range want {
		if levels[i].State != w {
			t.Errorf("level %d state = %s, want %s", i+1, levels[i].State, w)
		}
	}
	if len(levels[0].Stages) != 2 || len(levels[1].Stages) != 2 {
		t.Errorf("stage salah kelompok: %+v", levels)
	}
}

func TestGroupByLevelEmpty(t *testing.T) {
	if got := GroupByLevel(nil); got == nil || len(got) != 0 {
		t.Fatalf("harus slice kosong (bukan nil) agar JSON = [] : %#v", got)
	}
}

func TestLevelFor(t *testing.T) {
	cases := []struct {
		xp, level  int
		name       string
		start, nxt int
	}{
		{0, 1, "Novice", 0, 151},
		{150, 1, "Novice", 0, 151},
		{151, 2, "Apprentice", 151, 301},
		{450, 3, "Coder", 301, 451},
		{751, 6, "Grandmaster", 751, 0},
		{900, 6, "Grandmaster", 751, 0},
	}
	for _, c := range cases {
		lv, name, start, next := LevelFor(c.xp)
		if lv != c.level || name != c.name || start != c.start || next != c.nxt {
			t.Errorf("LevelFor(%d) = %d %s %d %d, want %d %s %d %d", c.xp, lv, name, start, next,
				c.level, c.name, c.start, c.nxt)
		}
	}
}

func TestChallengesOpenNeedsQuiz(t *testing.T) {
	s := StageState{State: StateUnlocked, QuizRequired: true}
	if s.ChallengesOpen() {
		t.Fatal("tantangan harus terkunci sebelum kuis lulus")
	}
	s.QuizPassed = true
	if !s.ChallengesOpen() {
		t.Fatal("tantangan harus terbuka setelah kuis lulus")
	}
	s.State = StateLocked
	if s.ChallengesOpen() {
		t.Fatal("modul terkunci tidak boleh membuka tantangan")
	}
}

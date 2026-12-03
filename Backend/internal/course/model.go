// Package course: peta belajar (Level -> Modul), materi, catatan, kunci tantangan, dan progres.
package course

import "time"

const (
	StateLocked    = "locked"
	StateUnlocked  = "unlocked"
	StateCompleted = "completed"

	// Status satu challenge (chip E1, E2, ... di halaman eksekusi kode).
	ChallengeDone    = "done"    // sudah Success
	ChallengeCurrent = "current" // challenge yang sedang dikerjakan
	ChallengeLocked  = "locked"  // menunggu kuis lulus / challenge sebelumnya selesai
)

// StageState = satu modul di peta, lengkap dengan status milik user.
type StageState struct {
	ID                 int      `json:"-"`
	LevelNumber        int      `json:"level_number"`
	LevelTitle         string   `json:"-"`
	LevelDescription   string   `json:"-"`
	Slug               string   `json:"slug"`
	Title              string   `json:"title"`
	Description        string   `json:"description"`
	Position           int      `json:"position"`
	ModuleNumber       int      `json:"module_number"`
	ChapterTitle       string   `json:"chapter_title"`
	LearningObjectives []string `json:"learning_objectives"`
	TotalMinutes       int      `json:"total_minutes"`
	State              string   `json:"state"`
	ExercisesTotal     int      `json:"exercises_total"`
	ExercisesSolved    int      `json:"exercises_solved"`
	SectionsTotal      int      `json:"sections_total"`
	SectionsDone       int      `json:"sections_done"`
	QuizRequired       bool     `json:"quiz_required"` // modul punya bank soal kuis
	QuizPassed         bool     `json:"quiz_passed"`
}

// ChallengesOpen: tantangan hanya bisa dikerjakan bila modul terbuka dan kuisnya lulus.
func (s StageState) ChallengesOpen() bool {
	return s.State != StateLocked && (!s.QuizRequired || s.QuizPassed)
}

type MapLevel struct {
	Number      int          `json:"number"`
	Title       string       `json:"title"`
	Description string       `json:"description"`
	State       string       `json:"state"`
	Stages      []StageState `json:"stages"`
}

// ExerciseItem = satu challenge di dalam stage (Bab).
type ExerciseItem struct {
	ID         int    `json:"-"`
	Slug       string `json:"slug"`
	Code       string `json:"code"` // E1, E2, M1, H1 ... (huruf = tingkat, angka = urutan di tingkat itu)
	Title      string `json:"title"`
	Difficulty string `json:"difficulty"`
	XP         int    `json:"xp"`     // poin maksimal
	Points     int    `json:"points"` // poin yang didapat user (100% atau 70%)
	Minutes    int    `json:"estimated_minutes"`
	Solved     bool   `json:"solved"`
	Attempted  bool   `json:"attempted"`
	State      string `json:"state"` // done | current | locked
}

type StageDetail struct {
	StageState
	TrackTitle string         `json:"track_title"` // judul level
	Bab        int            `json:"bab"`         // nomor modul
	Exercises  []ExerciseItem `json:"exercises"`
}

// ExerciseContext = header + bilah chip pada halaman eksekusi kode.
type ExerciseContext struct {
	TrackTitle  string         `json:"track_title"`
	LevelNumber int            `json:"level_number"`
	Bab         int            `json:"bab"`
	StageSlug   string         `json:"stage_slug"`
	StageTitle  string         `json:"stage_title"`
	Code        string         `json:"code"`
	Challenges  []ExerciseItem `json:"challenges"`
	StageLocked bool           `json:"-"`
}

type Section struct {
	ID       int    `json:"id"`
	Position int    `json:"position"`
	Title    string `json:"title"`
	Content  string `json:"content"` // Markdown
	Done     bool   `json:"done"`
	Note     string `json:"note"`
}

type Progress struct {
	Username          string  `json:"username"`
	TotalXP           int     `json:"total_xp"`
	Level             int     `json:"level"`
	LevelName         string  `json:"level_name"`
	LevelStartXP      int     `json:"level_start_xp"`
	NextLevelXP       int     `json:"next_level_xp"` // 0 = sudah level tertinggi
	ExercisesSolved   int     `json:"exercises_solved"`
	SectionsDone      int     `json:"sections_done"`
	StagesCompleted   int     `json:"stages_completed"`
	StagesTotal       int     `json:"stages_total"`
	CurrentStage      string  `json:"current_stage"` // slug modul berikutnya ("" jika semua selesai)
	CurrentStageTitle string  `json:"current_stage_title"`
	Badges            []Badge `json:"badges"`
}

type Badge struct {
	Code        string     `json:"code"`
	Name        string     `json:"name"`
	Category    string     `json:"category"`
	Description string     `json:"description"`
	EarnedAt    *time.Time `json:"earned_at"` // nil = belum didapat
}

const xpPerLevel = 150

var levelNames = []string{"Novice", "Apprentice", "Coder", "Expert", "Master", "Grandmaster"}

// LevelFor: 900 EXP dibagi 6 level @150. Naik level saat EXP >= batas bawah level
// berikutnya (151, 301, 451, 601, 751). EXP tidak pernah berkurang, jadi level tidak turun.
func LevelFor(xp int) (level int, name string, startXP, nextXP int) {
	level = 1
	for level < len(levelNames) && xp >= level*xpPerLevel+1 {
		level++
	}
	if level > 1 {
		startXP = (level-1)*xpPerLevel + 1
	}
	if level < len(levelNames) {
		nextXP = level*xpPerLevel + 1
	}
	return level, levelNames[level-1], startXP, nextXP
}

// GroupByLevel mengelompokkan stage (yang sudah terurut) menjadi level.
// Status level: completed jika semua stage selesai, locked jika stage
// pertamanya terkunci, selain itu unlocked.
func GroupByLevel(stages []StageState) []MapLevel {
	levels := []MapLevel{}
	for _, s := range stages {
		if n := len(levels); n == 0 || levels[n-1].Number != s.LevelNumber {
			levels = append(levels, MapLevel{
				Number: s.LevelNumber, Title: s.LevelTitle, Description: s.LevelDescription,
				Stages: []StageState{},
			})
		}
		l := &levels[len(levels)-1]
		l.Stages = append(l.Stages, s)
	}
	for i := range levels {
		l := &levels[i]
		allDone := true
		for _, s := range l.Stages {
			if s.State != StateCompleted {
				allDone = false
			}
		}
		switch {
		case allDone:
			l.State = StateCompleted
		case l.Stages[0].State == StateLocked:
			l.State = StateLocked
		default:
			l.State = StateUnlocked
		}
	}
	return levels
}

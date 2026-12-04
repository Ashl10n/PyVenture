// Package profile: pengaturan profil (nama tampilan, bio, avatar, banner, sandi),
// halaman profil publik, dan pertemanan.
package profile

import (
	"errors"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// Banner bawaan & warna aksen yang boleh dipilih (tampilannya ditentukan frontend).
var (
	BannerPresets = []string{"summit", "aurora", "ember", "forest", "ocean", "midnight"}
	Accents       = []string{"peach", "ice", "mint", "violet", "gold"}
)

const (
	maxDisplayName = 40
	maxBio         = 160
	maxLocation    = 40
	maxAvatarBytes = 300 << 10 // avatar sudah dikecilkan di browser (256x256)
	maxBannerBytes = 1 << 20   // banner 1500x500
	maxPending     = 50        // permintaan pertemanan keluar yang belum dijawab
)

// Status hubungan user yang sedang login dengan profil yang dilihat.
const (
	RelSelf     = "self"
	RelNone     = "none"
	RelOutgoing = "outgoing" // aku sudah mengirim permintaan
	RelIncoming = "incoming" // dia mengirim permintaan ke aku
	RelFriends  = "friends"
)

type Badge struct {
	Code        string    `json:"code"`
	Name        string    `json:"name"`
	Category    string    `json:"category"`
	Description string    `json:"description"`
	EarnedAt    time.Time `json:"earned_at"`
}

// Profile = halaman profil (publik untuk user yang login; email hanya untuk diri sendiri).
type Profile struct {
	ID              string    `json:"id"`
	Username        string    `json:"username"`
	Email           string    `json:"email,omitempty"`
	DisplayName     string    `json:"display_name"`
	Bio             string    `json:"bio"`
	Location        string    `json:"location"`
	BannerPreset    string    `json:"banner_preset"`
	Accent          string    `json:"accent"`
	AvatarURL       *string   `json:"avatar_url"`
	BannerURL       *string   `json:"banner_url"`
	JoinedAt        time.Time `json:"joined_at"`
	XP              int       `json:"xp"`
	Score           int       `json:"score"`
	Level           int       `json:"level"`
	LevelName       string    `json:"level_name"`
	ExercisesSolved int       `json:"exercises_solved"`
	BadgesTotal     int       `json:"badges_total"`
	Rank            int       `json:"rank"`
	FriendsCount    int       `json:"friends_count"`
	Relation        string    `json:"relation"`
	FriendRequests  int       `json:"friend_requests"` // permintaan masuk; hanya untuk diri sendiri
	Badges          []Badge   `json:"badges"`          // hanya yang sudah didapat
}

// Card = satu baris di daftar teman / hasil pencarian.
type Card struct {
	Username    string     `json:"username"`
	DisplayName string     `json:"display_name"`
	AvatarURL   *string    `json:"avatar_url"`
	Accent      string     `json:"accent"`
	XP          int        `json:"xp"`
	Level       int        `json:"level"`
	LevelName   string     `json:"level_name"`
	Relation    string     `json:"relation"`
	Since       *time.Time `json:"since,omitempty"`
}

// Update = isi form "Edit profil". Field nil = tidak diubah.
type Update struct {
	Username     *string `json:"username"`
	DisplayName  *string `json:"display_name"`
	Bio          *string `json:"bio"`
	Location     *string `json:"location"`
	BannerPreset *string `json:"banner_preset"`
	Accent       *string `json:"accent"`
}

var errInvalid = errors.New("invalid")

type validationError struct{ msg string }

func (e validationError) Error() string   { return e.msg }
func (e validationError) Is(t error) bool { return t == errInvalid }

func invalid(msg string) error { return validationError{msg} }

func oneOf(v string, list []string) bool {
	for _, x := range list {
		if v == x {
			return true
		}
	}
	return false
}

// cleanText merapikan spasi dan menolak karakter kontrol (kecuali baris baru bila multiline).
func cleanText(s string, max int, multiline bool, field string) (string, error) {
	s = strings.TrimSpace(s)
	if !utf8.ValidString(s) {
		return "", invalid(field + " tidak valid")
	}
	for _, r := range s {
		if unicode.IsControl(r) && !(multiline && r == '\n') {
			return "", invalid(field + " mengandung karakter yang tidak diizinkan")
		}
	}
	if multiline {
		// Maksimal satu baris kosong berturut-turut.
		for strings.Contains(s, "\n\n\n") {
			s = strings.ReplaceAll(s, "\n\n\n", "\n\n")
		}
	}
	if utf8.RuneCountInString(s) > max {
		return "", invalid(field + " maksimal " + strconv.Itoa(max) + " karakter")
	}
	return s, nil
}

// ValidUsername: 3-30 karakter, huruf/angka/titik/garis bawah/strip (dipakai di URL /u/:username).
func ValidUsername(u string) error {
	if n := utf8.RuneCountInString(u); n < 3 || n > 30 {
		return invalid("username harus 3-30 karakter")
	}
	for _, r := range u {
		if !(r < unicode.MaxASCII && (unicode.IsLetter(r) || unicode.IsDigit(r) || r == '_' || r == '.' || r == '-')) {
			return invalid("username hanya boleh huruf, angka, titik, garis bawah, dan strip")
		}
	}
	return nil
}

// Normalize memvalidasi dan merapikan isi Update di tempat.
func (u *Update) Normalize() error {
	if u.Username != nil {
		v := strings.TrimSpace(*u.Username)
		if err := ValidUsername(v); err != nil {
			return err
		}
		u.Username = &v
	}
	fields := []struct {
		p         **string
		max       int
		multiline bool
		name      string
	}{
		{&u.DisplayName, maxDisplayName, false, "nama tampilan"},
		{&u.Bio, maxBio, true, "bio"},
		{&u.Location, maxLocation, false, "lokasi"},
	}
	for _, f := range fields {
		if *f.p == nil {
			continue
		}
		v, err := cleanText(**f.p, f.max, f.multiline, f.name)
		if err != nil {
			return err
		}
		*f.p = &v
	}
	if u.BannerPreset != nil && !oneOf(*u.BannerPreset, BannerPresets) {
		return invalid("banner tidak dikenal")
	}
	if u.Accent != nil && !oneOf(*u.Accent, Accents) {
		return invalid("warna aksen tidak dikenal")
	}
	return nil
}

// imageType mengembalikan content type gambar yang diizinkan, berdasarkan isi file
// (bukan header dari klien). SVG/GIF ditolak.
func imageType(data []byte) (string, bool) {
	switch {
	case len(data) > 8 && string(data[:8]) == "\x89PNG\r\n\x1a\n":
		return "image/png", true
	case len(data) > 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF:
		return "image/jpeg", true
	case len(data) > 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP":
		return "image/webp", true
	}
	return "", false
}

// likePattern meloloskan wildcard LIKE (% _ \) dari kata kunci pencarian.
func likePattern(q string) string {
	r := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return "%" + r.Replace(q) + "%"
}

package profile

import (
	"errors"
	"strings"
	"testing"
)

func ptr(s string) *string { return &s }

func TestValidUsername(t *testing.T) {
	for _, ok := range []string{"abc", "lioo_22", "a.b-c", strings.Repeat("x", 30)} {
		if err := ValidUsername(ok); err != nil {
			t.Errorf("%q harus valid: %v", ok, err)
		}
	}
	for _, bad := range []string{"ab", strings.Repeat("x", 31), "ada spasi", "a/b", "émile", "<script>"} {
		if ValidUsername(bad) == nil {
			t.Errorf("%q harus ditolak", bad)
		}
	}
}

func TestNormalize(t *testing.T) {
	u := Update{
		Username:    ptr("  lioo  "),
		DisplayName: ptr("  Lioo Petualang "),
		Bio:         ptr("baris 1\n\n\n\nbaris 2"),
		Accent:      ptr("mint"),
	}
	if err := u.Normalize(); err != nil {
		t.Fatal(err)
	}
	if *u.Username != "lioo" || *u.DisplayName != "Lioo Petualang" || *u.Bio != "baris 1\n\nbaris 2" {
		t.Fatalf("hasil normalisasi salah: %q %q %q", *u.Username, *u.DisplayName, *u.Bio)
	}

	bad := []Update{
		{DisplayName: ptr(strings.Repeat("a", 41))},
		{DisplayName: ptr("nama\nbaru")},
		{Bio: ptr(strings.Repeat("é", 161))},
		{BannerPreset: ptr("pelangi")},
		{Accent: ptr("red")},
		{Location: ptr("tab\there")},
	}
	for i, b := range bad {
		if err := b.Normalize(); !errors.Is(err, errInvalid) {
			t.Errorf("kasus %d harus ditolak, dapat %v", i, err)
		}
	}
	// Bio 160 karakter multibyte masih boleh.
	ok := Update{Bio: ptr(strings.Repeat("é", 160))}
	if err := ok.Normalize(); err != nil {
		t.Errorf("bio 160 karakter harus boleh: %v", err)
	}
}

func TestImageType(t *testing.T) {
	cases := map[string]string{
		"\x89PNG\r\n\x1a\n\x00\x00":          "image/png",
		"\xFF\xD8\xFF\xE0\x00\x10":           "image/jpeg",
		"RIFF\x00\x00\x00\x00WEBPVP8 ":       "image/webp",
		"<svg xmlns='http://www.w3.org'>":    "",
		"GIF89a\x01\x00\x01\x00\x00\x00\x00": "",
	}
	for in, want := range cases {
		got, ok := imageType([]byte(in))
		if got != want || ok != (want != "") {
			t.Errorf("imageType(%q) = %q,%v; mau %q", in[:4], got, ok, want)
		}
	}
}

func TestLikePattern(t *testing.T) {
	if got := likePattern(`a%b_c\`); got != `%a\%b\_c\\%` {
		t.Fatalf("likePattern = %q", got)
	}
}

func TestIsUUID(t *testing.T) {
	if !isUUID("3f2b8c1e-9a4d-4e5f-8a7b-0c1d2e3f4a5b") {
		t.Error("uuid valid ditolak")
	}
	for _, bad := range []string{"", "3f2b8c1e9a4d4e5f8a7b0c1d2e3f4a5b----", "zz2b8c1e-9a4d-4e5f-8a7b-0c1d2e3f4a5b"} {
		if isUUID(bad) {
			t.Errorf("%q harus ditolak", bad)
		}
	}
}

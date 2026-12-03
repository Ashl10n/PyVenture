package learning

import (
	"strings"
	"testing"
)

func TestRulesRequiredKeywordIgnoresCommentsAndStrings(t *testing.T) {
	r := Rules{Required: []string{"for"}}
	cases := map[string]bool{
		"for i in range(5):\n    print(i)\n": true,
		"# for loop\nprint(1)\n":             false, // hanya di komentar
		`print("for")`:                       false, // hanya di dalam string
		"print('''\nfor\n''')":               false, // string tiga kutip
		"format = 1\nprint(format)":          false, // bukan token utuh
	}
	for code, ok := range cases {
		if got := len(r.Check(code)) == 0; got != ok {
			t.Errorf("Check(%q) lolos = %v, want %v", code, got, ok)
		}
	}
}

func TestRulesKeywordIsWholeToken(t *testing.T) {
	r := Rules{Required: []string{"and"}}
	if len(r.Check("import random\nprint(random.randint(1, 2))")) == 0 {
		t.Fatal(`"random" tidak boleh dihitung sebagai "and"`)
	}
	if v := r.Check("if a > 1 and b > 1:\n    pass"); len(v) != 0 {
		t.Fatalf("and dipakai tapi ditolak: %v", v)
	}
}

func TestRulesForbiddenIgnoresWhitespace(t *testing.T) {
	r := Rules{Forbidden: []string{`print("5")`}}
	for _, code := range []string{`print("5")`, `print( "5" )`, "print(\n  \"5\"\n)"} {
		v := r.Check(code)
		if len(v) != 1 || !strings.Contains(v[0], "Tidak boleh") {
			t.Errorf("Check(%q) = %v, harus ditolak", code, v)
		}
	}
	if v := r.Check("print(2 + 3)  # jangan print(\"5\")"); len(v) != 0 {
		t.Errorf("pola di komentar tidak boleh dihitung: %v", v)
	}
}

func TestRulesIdentifierMayBeInsideString(t *testing.T) {
	// Nilai default kota="Jakarta" memang berupa string.
	r := Rules{Required: []string{"Jakarta"}}
	if v := r.Check(`def f(kota="Jakarta"): return kota`); len(v) != 0 {
		t.Fatalf("Jakarta di string harus dihitung: %v", v)
	}
	if v := r.Check("# Jakarta\nprint(1)"); len(v) != 1 {
		t.Fatalf("Jakarta di komentar tidak boleh dihitung: %v", v)
	}
}

func TestRulesEscapedQuoteDoesNotEndString(t *testing.T) {
	r := Rules{Required: []string{"while"}}
	code := `print("a \" while")` + "\n"
	if len(r.Check(code)) == 0 {
		t.Fatal(`\" tidak boleh menutup string; "while" ada di dalam string`)
	}
}

func TestPointsFor(t *testing.T) {
	cases := []struct{ xp, wrong, want int }{
		{10, 0, 10}, {10, 1, 7}, {10, 9, 7}, {30, 2, 21}, {50, 1, 35}, {50, 0, 50},
	}
	for _, c := range cases {
		if got := PointsFor(c.xp, 30, c.wrong); got != c.want {
			t.Errorf("PointsFor(%d, 30, %d) = %d, want %d", c.xp, c.wrong, got, c.want)
		}
	}
}

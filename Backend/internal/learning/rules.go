package learning

import (
	"regexp"
	"strings"
	"unicode"
)

// Rules = aturan penulisan kode dari soal ("Wajib menggunakan ..." / "Tidak boleh ...").
// Dicek SEBELUM kode dijalankan; pelanggaran = verdict rule_violation (dihitung WA).
//
// Cara pencocokan (supaya tidak bisa diakali dengan komentar, string, atau spasi):
//   - Kata kunci Python (for, while, and, return, ...) dicocokkan sebagai token utuh pada
//     kode tanpa komentar DAN tanpa isi string: "random" tidak dihitung "and",
//     "# for" dan print("for") tidak dihitung "for".
//   - Nama lain (barang, harga, Jakarta, ...) dicocokkan sebagai kata utuh pada kode tanpa
//     komentar (isi string ikut dihitung, karena nilai seperti "Jakarta" memang berupa string).
//   - Pola lain (print("5"), [1:5], super().__init__, x = 5) dicocokkan pada kode tanpa
//     komentar dengan SEMUA spasi dibuang: print( "5" ) tetap tertangkap.
type Rules struct {
	Required  []string `json:"required"`
	Forbidden []string `json:"forbidden"`
}

var identPattern = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)

var pythonKeywords = map[string]bool{
	"False": true, "None": true, "True": true, "and": true, "as": true, "assert": true,
	"async": true, "await": true, "break": true, "class": true, "continue": true, "def": true,
	"del": true, "elif": true, "else": true, "except": true, "finally": true, "for": true,
	"from": true, "global": true, "if": true, "import": true, "in": true, "is": true,
	"lambda": true, "nonlocal": true, "not": true, "or": true, "pass": true, "raise": true,
	"return": true, "try": true, "while": true, "with": true, "yield": true,
}

// Check mengembalikan daftar pelanggaran (kosong = lolos).
func (r Rules) Check(code string) []string {
	if len(r.Required) == 0 && len(r.Forbidden) == 0 {
		return nil
	}
	src := scan(code)
	var out []string
	for _, p := range r.Required {
		if !src.has(p) {
			out = append(out, "Wajib menggunakan: "+strings.TrimSpace(p))
		}
	}
	for _, p := range r.Forbidden {
		if src.has(p) {
			out = append(out, "Tidak boleh menggunakan: "+strings.TrimSpace(p))
		}
	}
	return out
}

type scanned struct {
	noComments string // kode tanpa komentar (string tetap ada)
	skeleton   string // kode tanpa komentar dan tanpa isi string
	compact    string // noComments tanpa spasi sama sekali
}

func (s scanned) has(pattern string) bool {
	p := strings.TrimSpace(pattern)
	if p == "" {
		return true
	}
	if identPattern.MatchString(p) {
		hay := s.noComments
		if pythonKeywords[p] {
			hay = s.skeleton
		}
		return regexp.MustCompile(`\b` + regexp.QuoteMeta(p) + `\b`).MatchString(hay)
	}
	return strings.Contains(s.compact, removeSpace(p))
}

// scan adalah lexer Python kecil: membuang komentar dan mengenali literal string
// (kutip tunggal, kutip ganda, dan tiga kutip; prefix f/r/b hanyalah huruf biasa
// sebelum tanda kutip). Backslash di dalam string selalu meloloskan karakter
// berikutnya, sehingga \" tidak menutup string.
func scan(code string) scanned {
	var noComments, skeleton strings.Builder
	rs := []rune(code)
	for i := 0; i < len(rs); {
		c := rs[i]
		switch {
		case c == '#':
			for i < len(rs) && rs[i] != '\n' {
				i++
			}
		case c == '"' || c == '\'':
			quote := string(c)
			if i+2 < len(rs) && rs[i+1] == c && rs[i+2] == c {
				quote = strings.Repeat(string(c), 3)
			}
			end := stringEnd(rs, i+len(quote), quote)
			noComments.WriteString(string(rs[i:end]))
			skeleton.WriteString(quote + quote)
			i = end
		default:
			noComments.WriteRune(c)
			skeleton.WriteRune(c)
			i++
		}
	}
	nc := noComments.String()
	return scanned{noComments: nc, skeleton: skeleton.String(), compact: removeSpace(nc)}
}

// stringEnd mengembalikan indeks tepat setelah penutup string yang dimulai di start.
// String satu baris yang tidak ditutup berhenti di akhir baris (SyntaxError nanti
// dilaporkan Python sendiri saat dijalankan).
func stringEnd(rs []rune, start int, quote string) int {
	q := []rune(quote)
	for i := start; i < len(rs); i++ {
		switch {
		case rs[i] == '\\':
			i++
		case len(q) == 1 && rs[i] == '\n':
			return i
		case rs[i] == q[0] && i+len(q) <= len(rs) && string(rs[i:i+len(q)]) == quote:
			return i + len(q)
		}
	}
	return len(rs)
}

func removeSpace(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsSpace(r) {
			return -1
		}
		return r
	}, s)
}

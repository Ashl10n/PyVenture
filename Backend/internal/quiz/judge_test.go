package quiz

import (
	"encoding/json"
	"slices"
	"testing"
)

func TestParseAnswer(t *testing.T) {
	for raw, want := range map[string][]int64{
		`7`:       {7},
		`[3,1,2]`: {3, 1, 2},
		`[]`:      {},
	} {
		got, err := parseAnswer(json.RawMessage(raw))
		if err != nil || !slices.Equal(got, want) {
			t.Errorf("parseAnswer(%s) = %v, %v; mau %v", raw, got, err, want)
		}
	}
	for _, raw := range []string{`"a"`, `{"x":1}`, `[1,"b"]`, `1.5`} {
		if _, err := parseAnswer(json.RawMessage(raw)); err == nil {
			t.Errorf("parseAnswer(%s) seharusnya error", raw)
		}
	}
}

func TestJudge(t *testing.T) {
	opts := []int64{10, 11, 12, 13}
	cases := []struct {
		name           string
		kind           string
		chosen, key    []int64
		correct, valid bool
	}{
		{"single benar", KindSingle, []int64{11}, []int64{11}, true, true},
		{"single salah", KindSingle, []int64{12}, []int64{11}, false, true},
		{"single dua pilihan", KindSingle, []int64{11, 12}, []int64{11}, false, false},
		{"single opsi soal lain", KindSingle, []int64{99}, []int64{11}, false, false},
		{"kosong", KindSingle, nil, []int64{11}, false, false},

		{"multiple persis", KindMultiple, []int64{13, 10}, []int64{10, 13}, true, true},
		{"multiple kurang satu", KindMultiple, []int64{10}, []int64{10, 13}, false, true},
		{"multiple kelebihan", KindMultiple, []int64{10, 11, 13}, []int64{10, 13}, false, true},
		{"multiple duplikat", KindMultiple, []int64{10, 10}, []int64{10, 13}, false, false},

		{"order benar", KindOrder, []int64{12, 10, 13, 11}, []int64{12, 10, 13, 11}, true, true},
		{"order salah", KindOrder, []int64{10, 12, 13, 11}, []int64{12, 10, 13, 11}, false, true},
		{"order tidak lengkap", KindOrder, []int64{12, 10, 13}, []int64{12, 10, 13, 11}, false, false},
		{"order duplikat", KindOrder, []int64{12, 12, 13, 11}, []int64{12, 10, 13, 11}, false, false},
	}
	for _, c := range cases {
		correct, valid := judge(c.kind, c.chosen, opts, c.key)
		if correct != c.correct || valid != c.valid {
			t.Errorf("%s: judge = (%v, %v), mau (%v, %v)", c.name, correct, valid, c.correct, c.valid)
		}
	}
}

func TestUnsolvedOrder(t *testing.T) {
	key := []int64{1, 2, 3}
	if got := unsolvedOrder([]int64{1, 2, 3}, key); slices.Equal(got, key) {
		t.Errorf("urutan awal masih sama dengan kunci: %v", got)
	}
	if got := unsolvedOrder([]int64{3, 1, 2}, key); !slices.Equal(got, []int64{3, 1, 2}) {
		t.Errorf("urutan yang sudah teracak tidak boleh diubah: %v", got)
	}
}

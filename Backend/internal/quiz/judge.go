package quiz

import (
	"encoding/json"
	"errors"
	"slices"
)

// Jenis soal (kolom quiz_questions.kind, migrasi 017).
const (
	KindSingle   = "single"   // satu jawaban (radio)
	KindMultiple = "multiple" // pilih semua yang benar (checkbox)
	KindOrder    = "order"    // susun urutan (drag & drop)
)

var errBadAnswer = errors.New("format jawaban tidak valid")

// parseAnswer menerima angka (single, format lama) atau array angka (multiple / order).
func parseAnswer(raw json.RawMessage) ([]int64, error) {
	var one int64
	if err := json.Unmarshal(raw, &one); err == nil {
		return []int64{one}, nil
	}
	var many []int64
	if err := json.Unmarshal(raw, &many); err != nil {
		return nil, errBadAnswer
	}
	return many, nil
}

// judge menilai satu jawaban.
//   - options: semua id pilihan soal itu.
//   - key: id pilihan benar (single/multiple), atau semua id dalam urutan benar (order).
//
// valid = false bila jawaban tidak berbentuk jawaban sah untuk jenis soal itu
// (kosong, pilihan dari soal lain, duplikat, urutan tidak lengkap).
func judge(kind string, chosen, options, key []int64) (correct, valid bool) {
	if len(chosen) == 0 || hasDup(chosen) {
		return false, false
	}
	for _, c := range chosen {
		if !slices.Contains(options, c) {
			return false, false
		}
	}
	switch kind {
	case KindMultiple:
		return sameSet(chosen, key), true
	case KindOrder:
		if len(chosen) != len(options) {
			return false, false
		}
		return slices.Equal(chosen, key), true
	default: // single
		if len(chosen) != 1 {
			return false, false
		}
		return slices.Contains(key, chosen[0]), true
	}
}

func hasDup(xs []int64) bool {
	seen := make(map[int64]bool, len(xs))
	for _, x := range xs {
		if seen[x] {
			return true
		}
		seen[x] = true
	}
	return false
}

func sameSet(a, b []int64) bool {
	if len(a) != len(b) {
		return false
	}
	for _, x := range a {
		if !slices.Contains(b, x) {
			return false
		}
	}
	return true
}

// unsolvedOrder memastikan urutan awal soal susun urutan tidak kebetulan sudah benar
// (kalau sama, digeser satu langkah). shown dan key berisi id yang sama.
func unsolvedOrder(shown, key []int64) []int64 {
	if len(shown) < 2 || !slices.Equal(shown, key) {
		return shown
	}
	return append(slices.Clone(shown[1:]), shown[0])
}

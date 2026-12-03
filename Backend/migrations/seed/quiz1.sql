
-- Seed Kuis Modul 1: 5 soal pilihan ganda (2 poin/soal, lulus jika >= 3 benar)
-- Sumber: Quiz Modul 1 di MATERI PROMNET MODUL 1. Aman dijalankan ulang. Jalankan setelah stage1.sql.
-- Tambah soal baru ke bank soal dengan position 6, 7, dst. (tiap percobaan mengundi 5 soal).


INSERT INTO quiz_questions (stage_id, position, question, code_snippet, explanation, points, is_active)
SELECT s.id, v.pos, v.question, v.code_snippet, v.explanation, 2, true
FROM (VALUES
(1, $q$Siapa pencipta bahasa pemrograman Python?$q$, $q$$q$, $q$Python dirancang oleh Guido van Rossum dan pertama kali muncul tahun 1991.$q$),
(2, $q$Apa output yang dihasilkan jika kita menjalankan print(nama)?$q$, $q$namaDepan = "Budi"
namaBelakang = "Susanto"
nama = namaDepan + namaBelakang$q$, $q$Operator + menggabungkan string apa adanya tanpa menambahkan spasi.$q$),
(3, $q$Apa yang akan terjadi jika kode di atas dijalankan?$q$, $q$umur = 20
umur = "dua puluh satu"$q$, $q$Variabel di Python bersifat dinamis, sehingga tipe datanya boleh berubah.$q$),
(4, $q$Manakah pernyataan yang BENAR mengenai tipe data di Python?$q$, $q$$q$, $q$Set menyimpan data unik tanpa urutan. Tuple immutable, List mutable, dan desimal memakai float.$q$),
(5, $q$Berapakah hasil dari operasi berikut ini?$q$, $q$print(10 + 2 * 3)$q$, $q$Perkalian dikerjakan lebih dulu: 2 * 3 = 6, lalu 10 + 6 = 16.$q$)
) AS v(pos, question, code_snippet, explanation)
CROSS JOIN stages s
WHERE s.slug = 'modul-1'
ON CONFLICT (stage_id, position) DO UPDATE SET
    question = EXCLUDED.question, code_snippet = EXCLUDED.code_snippet,
    explanation = EXCLUDED.explanation, points = EXCLUDED.points, is_active = EXCLUDED.is_active;

-- Reset kunci dulu agar index "satu jawaban benar per soal" tidak bentrok saat kunci dipindah.
UPDATE quiz_options SET is_correct = false
WHERE question_id IN (SELECT q.id FROM quiz_questions q JOIN stages s ON s.id = q.stage_id
                      WHERE s.slug = 'modul-1');

INSERT INTO quiz_options (question_id, label, content, is_correct)
SELECT q.id, v.label, v.content, v.is_correct
FROM (VALUES
(1, 'A', $q$James Gosling$q$, false),
(1, 'B', $q$Guido van Rossum$q$, true),
(1, 'C', $q$Dennis Ritchie$q$, false),
(1, 'D', $q$Brendan Eich$q$, false),
(2, 'A', $q$Budi Susanto$q$, false),
(2, 'B', $q$BudiSusanto$q$, true),
(2, 'C', $q$Budi + Susanto$q$, false),
(2, 'D', $q$Error$q$, false),
(3, 'A', $q$Terjadi error karena variabel tidak boleh diubah tipenya$q$, false),
(3, 'B', $q$Program berjalan normal karena Python bersifat dinamis$q$, true),
(3, 'C', $q$Variabel umur akan terhapus otomatis$q$, false),
(3, 'D', $q$Python akan mengubah string menjadi integer$q$, false),
(4, 'A', $q$Tipe data Tuple isinya bisa diubah (mutable)$q$, false),
(4, 'B', $q$Tipe data List isinya tidak bisa diubah (immutable)$q$, false),
(4, 'C', $q$Tipe data Set adalah kumpulan data unik yang tidak berurutan$q$, true),
(4, 'D', $q$Tipe data Integer digunakan untuk bilangan desimal$q$, false),
(5, 'A', $q$36$q$, false),
(5, 'B', $q$16$q$, true),
(5, 'C', $q$60$q$, false),
(5, 'D', $q$24$q$, false)
) AS v(pos, label, content, is_correct)
JOIN stages s ON s.slug = 'modul-1'
JOIN quiz_questions q ON q.stage_id = s.id AND q.position = v.pos
ON CONFLICT (question_id, label) DO UPDATE SET content = EXCLUDED.content, is_correct = EXCLUDED.is_correct;

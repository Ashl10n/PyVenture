
-- Seed Kuis Modul 3: 5 soal pilihan ganda (2 poin/soal, lulus jika >= 3 benar)
-- Sumber: Quiz Modul 3 di MATERI PROMNET MODUL 3. Aman dijalankan ulang. Jalankan setelah stage3.sql.
-- Tambah soal baru ke bank soal dengan position 6, 7, dst. (tiap percobaan mengundi 5 soal).


INSERT INTO quiz_questions (stage_id, position, question, code_snippet, explanation, points, is_active)
SELECT s.id, v.pos, v.question, v.code_snippet, v.explanation, 2, true
FROM (VALUES
(1, $q$Manakah pernyataan yang BENAR mengenai perbedaan List dan Tuple?$q$, $q$$q$, $q$List mutable dan ditulis dengan [], Tuple immutable dan ditulis dengan ().$q$),
(2, $q$Apa hasil dari kode berikut?$q$, $q$angka = [10, 20, 30, 40, 50]
print(angka[1:4])$q$, $q$Slicing [1:4] mengambil indeks 1, 2, 3; batas akhir tidak termasuk.$q$),
(3, $q$Apa ciri utama dari tipe data Set?$q$, $q$$q$, $q$Set otomatis menghapus duplikat dan tidak punya indeks.$q$),
(4, $q$Bagaimana cara yang aman untuk mengambil nilai dari Dictionary jika kita tidak yakin apakah key-nya ada atau tidak?$q$, $q$$q$, $q$get() mengembalikan None (atau nilai default) jika key tidak ada, tanpa error.$q$),
(5, $q$Apa hasil dari operasi himpunan berikut?$q$, $q$a = {1, 2, 3}
b = {3, 4, 5}
print(a & b)$q$, $q$& adalah intersection (irisan): elemen yang ada di kedua set, yaitu 3.$q$)
) AS v(pos, question, code_snippet, explanation)
CROSS JOIN stages s
WHERE s.slug = 'modul-3'
ON CONFLICT (stage_id, position) DO UPDATE SET
    question = EXCLUDED.question, code_snippet = EXCLUDED.code_snippet,
    explanation = EXCLUDED.explanation, points = EXCLUDED.points, is_active = EXCLUDED.is_active;

-- Reset kunci dulu agar index "satu jawaban benar per soal" tidak bentrok saat kunci dipindah.
UPDATE quiz_options SET is_correct = false
WHERE question_id IN (SELECT q.id FROM quiz_questions q JOIN stages s ON s.id = q.stage_id
                      WHERE s.slug = 'modul-3');

INSERT INTO quiz_options (question_id, label, content, is_correct)
SELECT q.id, v.label, v.content, v.is_correct
FROM (VALUES
(1, 'A', $q$List bisa diubah (mutable), sedangkan Tuple tidak bisa diubah (immutable)$q$, true),
(1, 'B', $q$List tidak punya indeks, sedangkan Tuple punya indeks$q$, false),
(1, 'C', $q$Tuple hanya bisa berisi angka, sedangkan List bisa berisi tipe apa pun$q$, false),
(1, 'D', $q$List ditulis dengan (), sedangkan Tuple ditulis dengan []$q$, false),
(2, 'A', $q$[10, 20, 30]$q$, false),
(2, 'B', $q$[20, 30, 40]$q$, true),
(2, 'C', $q$[20, 30, 40, 50]$q$, false),
(2, 'D', $q$[10, 20, 30, 40]$q$, false),
(3, 'A', $q$Berurutan dan bisa diakses lewat indeks$q$, false),
(3, 'B', $q$Elemennya unik (tidak ada duplikat) dan tidak berurutan$q$, true),
(3, 'C', $q$Hanya bisa berisi angka dan tidak bisa diubah$q$, false),
(3, 'D', $q$Menyimpan data dalam pasangan key-value$q$, false),
(4, 'A', $q$data["key"]$q$, false),
(4, 'B', $q$data.get("key")$q$, true),
(4, 'C', $q$data.find("key")$q$, false),
(4, 'D', $q$data.fetch("key")$q$, false),
(5, 'A', $q${1, 2, 3, 4, 5}$q$, false),
(5, 'B', $q${3}$q$, true),
(5, 'C', $q${1, 2, 4, 5}$q$, false),
(5, 'D', $q${}$q$, false)
) AS v(pos, label, content, is_correct)
JOIN stages s ON s.slug = 'modul-3'
JOIN quiz_questions q ON q.stage_id = s.id AND q.position = v.pos
ON CONFLICT (question_id, label) DO UPDATE SET content = EXCLUDED.content, is_correct = EXCLUDED.is_correct;

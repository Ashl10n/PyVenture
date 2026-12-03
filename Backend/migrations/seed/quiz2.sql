
-- Seed Kuis Modul 2: 5 soal pilihan ganda (2 poin/soal, lulus jika >= 3 benar)
-- Sumber: Quiz Modul 2 di MATERI PROMNET MODUL 2. Aman dijalankan ulang. Jalankan setelah stage2.sql.
-- Tambah soal baru ke bank soal dengan position 6, 7, dst. (tiap percobaan mengundi 5 soal).


INSERT INTO quiz_questions (stage_id, position, question, code_snippet, explanation, points, is_active)
SELECT s.id, v.pos, v.question, v.code_snippet, v.explanation, 2, true
FROM (VALUES
(1, $q$Apa fungsi elif dalam percabangan Python?$q$, $q$$q$, $q$elif adalah kondisi alternatif yang dicek hanya jika kondisi sebelumnya False.$q$),
(2, $q$Apa yang terjadi jika indentasi di dalam blok if salah?$q$, $q$$q$, $q$Python memakai indentasi untuk menandai blok kode, sehingga salah indentasi memunculkan IndentationError.$q$),
(3, $q$Berapa kali total iterasi yang terjadi pada kode berikut?$q$, $q$for i in range(1, 4):
    for j in range(1, 3):
        print(i, j)$q$, $q$Loop luar berjalan 3 kali dan loop dalam 2 kali, jadi 3 × 2 = 6 iterasi.$q$),
(4, $q$Manakah nilai yang dianggap False dalam kondisi if?$q$, $q$$q$, $q$Nilai yang dianggap False: 0, "", [], None, dan False.$q$),
(5, $q$Apa output dari kode berikut?$q$, $q$i = 1
while i <= 5:
    if i == 3:
        break
    print(i)
    i += 1$q$, $q$Saat i == 3, break menghentikan loop sebelum angka 3 dicetak.$q$)
) AS v(pos, question, code_snippet, explanation)
CROSS JOIN stages s
WHERE s.slug = 'modul-2'
ON CONFLICT (stage_id, position) DO UPDATE SET
    question = EXCLUDED.question, code_snippet = EXCLUDED.code_snippet,
    explanation = EXCLUDED.explanation, points = EXCLUDED.points, is_active = EXCLUDED.is_active;

-- Reset kunci dulu agar index "satu jawaban benar per soal" tidak bentrok saat kunci dipindah.
UPDATE quiz_options SET is_correct = false
WHERE question_id IN (SELECT q.id FROM quiz_questions q JOIN stages s ON s.id = q.stage_id
                      WHERE s.slug = 'modul-2');

INSERT INTO quiz_options (question_id, label, content, is_correct)
SELECT q.id, v.label, v.content, v.is_correct
FROM (VALUES
(1, 'A', $q$Menjalankan blok jika kondisi sebelumnya False dan kondisi ini True$q$, true),
(1, 'B', $q$Mengulang blok kode$q$, false),
(1, 'C', $q$Menampilkan output$q$, false),
(1, 'D', $q$Menutup program$q$, false),
(2, 'A', $q$Program tetap jalan$q$, false),
(2, 'B', $q$Muncul error (IndentationError)$q$, true),
(2, 'C', $q$Indentasi diabaikan$q$, false),
(2, 'D', $q$Program jadi lebih cepat$q$, false),
(3, 'A', $q$3$q$, false),
(3, 'B', $q$4$q$, false),
(3, 'C', $q$6$q$, true),
(3, 'D', $q$9$q$, false),
(4, 'A', $q$"Halo"$q$, false),
(4, 'B', $q$1$q$, false),
(4, 'C', $q$0$q$, true),
(4, 'D', $q$-1$q$, false),
(5, 'A', $q$1 2 3 4 5$q$, false),
(5, 'B', $q$1 2 3$q$, false),
(5, 'C', $q$1 2$q$, true),
(5, 'D', $q$1 2 4 5$q$, false)
) AS v(pos, label, content, is_correct)
JOIN stages s ON s.slug = 'modul-2'
JOIN quiz_questions q ON q.stage_id = s.id AND q.position = v.pos
ON CONFLICT (question_id, label) DO UPDATE SET content = EXCLUDED.content, is_correct = EXCLUDED.is_correct;

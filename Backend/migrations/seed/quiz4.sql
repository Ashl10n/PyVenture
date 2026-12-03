
-- Seed Kuis Modul 4: 5 soal pilihan ganda (2 poin/soal, lulus jika >= 3 benar)
-- Sumber: Quiz Modul 4 di MATERI PROMNET MODUL 4. Aman dijalankan ulang. Jalankan setelah stage4.sql.
-- Tambah soal baru ke bank soal dengan position 6, 7, dst. (tiap percobaan mengundi 5 soal).


INSERT INTO quiz_questions (stage_id, position, question, code_snippet, explanation, points, is_active)
SELECT s.id, v.pos, v.question, v.code_snippet, v.explanation, 2, true
FROM (VALUES
(1, $q$Kata kunci apa yang digunakan untuk mendefinisikan sebuah fungsi di Python?$q$, $q$$q$, $q$Fungsi di Python didefinisikan dengan kata kunci def.$q$),
(2, $q$Apa perbedaan utama antara print() dan return di dalam sebuah fungsi?$q$, $q$$q$, $q$return mengembalikan nilai ke pemanggil; print() hanya menampilkan.$q$),
(3, $q$Apa output dari kode berikut?$q$, $q$def tambah(a, b):
    return a + b

print(tambah(2, 3))$q$, $q$tambah(2, 3) mengembalikan 2 + 3 = 5, lalu dicetak.$q$),
(4, $q$Apa output yang dihasilkan?$q$, $q$def sapa(nama, sapaan="Halo"):
    return sapaan + ", " + nama

print(sapa("Budi"))$q$, $q$Parameter sapaan tidak diisi sehingga memakai nilai default "Halo".$q$),
(5, $q$Apa output yang dihasilkan?$q$, $q$x = 10

def coba():
    x = 5
    print("Dalam fungsi:", x)

coba()
print("Di luar:", x)$q$, $q$x = 5 di dalam fungsi adalah variabel lokal; x global tetap 10.$q$)
) AS v(pos, question, code_snippet, explanation)
CROSS JOIN stages s
WHERE s.slug = 'modul-4'
ON CONFLICT (stage_id, position) DO UPDATE SET
    question = EXCLUDED.question, code_snippet = EXCLUDED.code_snippet,
    explanation = EXCLUDED.explanation, points = EXCLUDED.points, is_active = EXCLUDED.is_active;

-- Reset kunci dulu agar index "satu jawaban benar per soal" tidak bentrok saat kunci dipindah.
UPDATE quiz_options SET is_correct = false
WHERE question_id IN (SELECT q.id FROM quiz_questions q JOIN stages s ON s.id = q.stage_id
                      WHERE s.slug = 'modul-4');

INSERT INTO quiz_options (question_id, label, content, is_correct)
SELECT q.id, v.label, v.content, v.is_correct
FROM (VALUES
(1, 'A', $q$function$q$, false),
(1, 'B', $q$def$q$, true),
(1, 'C', $q$func$q$, false),
(1, 'D', $q$define$q$, false),
(2, 'A', $q$Keduanya sama saja, hanya berbeda penulisan$q$, false),
(2, 'B', $q$print() menampilkan ke layar, sedangkan return mengembalikan nilai yang bisa dipakai lagi$q$, true),
(2, 'C', $q$return menampilkan ke layar, sedangkan print() mengembalikan nilai$q$, false),
(2, 'D', $q$print() hanya bisa dipakai di luar fungsi$q$, false),
(3, 'A', $q$23$q$, false),
(3, 'B', $q$5$q$, true),
(3, 'C', $q$a + b$q$, false),
(3, 'D', $q$Error$q$, false),
(4, 'A', $q$Budi Halo$q$, false),
(4, 'B', $q$Halo, Budi$q$, true),
(4, 'C', $q$Error karena parameter sapaan tidak diisi$q$, false),
(4, 'D', $q$Halo$q$, false),
(5, 'A', $q$Dalam fungsi: 10 dan Di luar: 10$q$, false),
(5, 'B', $q$Dalam fungsi: 5 dan Di luar: 10$q$, true),
(5, 'C', $q$Dalam fungsi: 5 dan Di luar: 5$q$, false),
(5, 'D', $q$Error karena variabel x dobel$q$, false)
) AS v(pos, label, content, is_correct)
JOIN stages s ON s.slug = 'modul-4'
JOIN quiz_questions q ON q.stage_id = s.id AND q.position = v.pos
ON CONFLICT (question_id, label) DO UPDATE SET content = EXCLUDED.content, is_correct = EXCLUDED.is_correct;

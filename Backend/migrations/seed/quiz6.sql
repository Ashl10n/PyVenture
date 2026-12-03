
-- Seed Kuis Modul 6: 5 soal pilihan ganda (2 poin/soal, lulus jika >= 3 benar)
-- Sumber: Quiz Modul 6 di MATERI PROMNET MODUL 6. Aman dijalankan ulang. Jalankan setelah stage6.sql.
-- Tambah soal baru ke bank soal dengan position 6, 7, dst. (tiap percobaan mengundi 5 soal).


INSERT INTO quiz_questions (stage_id, position, question, code_snippet, explanation, points, is_active)
SELECT s.id, v.pos, v.question, v.code_snippet, v.explanation, 2, true
FROM (VALUES
(1, $q$Pada Tahap 1, mengapa input angka dari pengguna diubah menggunakan float() sebelum diproses?$q$, $q$$q$, $q$input() selalu menghasilkan string, sehingga perlu dikonversi agar bisa dihitung.$q$),
(2, $q$Mengapa ada pengecekan if angka2 != 0 sebelum melakukan pembagian?$q$, $q$elif pilihan == "4":
    if angka2 != 0:
        hasil = angka1 / angka2
        print("Hasil:", hasil)
    else:
        print("Error: Tidak bisa membagi dengan nol!")$q$, $q$Membagi dengan nol memunculkan ZeroDivisionError.$q$),
(3, $q$Apa yang terjadi jika fungsi bagi(10, 0) dipanggil?$q$, $q$def bagi(a, b):
    if b == 0:
        return "Error: Pembagian dengan nol!"
    return a / b$q$, $q$Karena b == 0, fungsi langsung mengembalikan pesan error sebelum membagi.$q$),
(4, $q$Pada Tahap 4, mengapa digunakan while True: untuk membungkus seluruh program kalkulator?$q$, $q$$q$, $q$while True mengulang terus sampai break dijalankan saat user memilih keluar.$q$),
(5, $q$Apa fungsi dari method .replace('.', '', 1).isdigit() pada kode di atas?$q$, $q$if not angka1_input.replace('.', '', 1).isdigit() or not angka2_input.replace('.', '', 1).isdigit():
    print("Input harus berupa angka!")
    continue$q$, $q$replace menghapus satu titik desimal, lalu isdigit() mengecek apakah sisanya angka.$q$)
) AS v(pos, question, code_snippet, explanation)
CROSS JOIN stages s
WHERE s.slug = 'modul-6'
ON CONFLICT (stage_id, position) DO UPDATE SET
    question = EXCLUDED.question, code_snippet = EXCLUDED.code_snippet,
    explanation = EXCLUDED.explanation, points = EXCLUDED.points, is_active = EXCLUDED.is_active;

-- Reset kunci dulu agar index "satu jawaban benar per soal" tidak bentrok saat kunci dipindah.
UPDATE quiz_options SET is_correct = false
WHERE question_id IN (SELECT q.id FROM quiz_questions q JOIN stages s ON s.id = q.stage_id
                      WHERE s.slug = 'modul-6');

INSERT INTO quiz_options (question_id, label, content, is_correct)
SELECT q.id, v.label, v.content, v.is_correct
FROM (VALUES
(1, 'A', $q$Agar tampilan menu menjadi lebih rapi$q$, false),
(1, 'B', $q$Karena input() menghasilkan string, sedangkan float() mengubahnya menjadi angka desimal agar bisa dihitung$q$, true),
(1, 'C', $q$Agar program bisa keluar secara otomatis$q$, false),
(1, 'D', $q$Karena float() wajib dipakai di semua program Python$q$, false),
(2, 'A', $q$Agar hasil pembagian selalu berupa bilangan bulat$q$, false),
(2, 'B', $q$Untuk mencegah error karena pembagian dengan nol tidak diperbolehkan dalam matematika$q$, true),
(2, 'C', $q$Agar program otomatis keluar setelah pembagian$q$, false),
(2, 'D', $q$Karena Python tidak mendukung operator /$q$, false),
(3, 'A', $q$Program akan crash dengan error ZeroDivisionError$q$, false),
(3, 'B', $q$Fungsi mengembalikan string "Error: Pembagian dengan nol!"$q$, true),
(3, 'C', $q$Fungsi mengembalikan 0$q$, false),
(3, 'D', $q$Fungsi mengembalikan None$q$, false),
(4, 'A', $q$Agar program hanya berjalan satu kali lalu berhenti$q$, false),
(4, 'B', $q$Agar kalkulator bisa digunakan berkali-kali tanpa harus menjalankan ulang program, dan berhenti hanya saat break dijalankan$q$, true),
(4, 'C', $q$Agar semua input otomatis menjadi angka$q$, false),
(4, 'D', $q$Agar program tidak bisa dihentikan sama sekali$q$, false),
(5, 'A', $q$Mengubah input string menjadi tipe float$q$, false),
(5, 'B', $q$Mengecek apakah input hanya berisi angka (termasuk satu titik desimal) agar program tidak error saat dikonversi ke float()$q$, true),
(5, 'C', $q$Menghapus semua angka dari input pengguna$q$, false),
(5, 'D', $q$Membulatkan angka desimal menjadi bilangan bulat$q$, false)
) AS v(pos, label, content, is_correct)
JOIN stages s ON s.slug = 'modul-6'
JOIN quiz_questions q ON q.stage_id = s.id AND q.position = v.pos
ON CONFLICT (question_id, label) DO UPDATE SET content = EXCLUDED.content, is_correct = EXCLUDED.is_correct;

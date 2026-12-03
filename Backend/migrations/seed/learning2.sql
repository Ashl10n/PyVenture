
-- Seed Latihan Soal Modul 2 (mode fungsi: dinilai dari nilai return): 6 tantangan (3 Easy 10 poin, 2 Medium 30 poin, 1 Hard 50 poin)
-- Sumber: LATIHAN TEST CASE MODUL 2. Aman dijalankan ulang. Jalankan setelah stage2.sql.
-- difficulty: beginner = Easy, intermediate = Medium, advanced = Hard. xp = poin maksimal.
-- Butuh migrasi 012 (match_mode 'function'). input test = pemanggilan, expected = nilai return.


INSERT INTO exercises (slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
                       input_format, output_format, starter_code, solution_code,
                       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns,
                       stage_id, is_public, penalty_percent)
SELECT v.*, s.id, true, 30
FROM (VALUES
('modul-2-tantangan-1', $q$Gerbang Genap Ganjil$q$, $q$Kamu tiba di gerbang ajaib dengan membawa sebuah angka bulat. Buat fungsi ganjil_genap(angka) yang me-return "genap" jika angka habis dibagi 2 (Gerbang Genap terbuka), dan "ganjil" jika tidak (Gerbang Ganjil terbuka).$q$, $q$Di PyVenture, ada dua gerbang ajaib: Gerbang Genap dan Gerbang Ganjil. Setiap gerbang hanya terbuka untuk nomor tertentu. Kamu harus menentukan gerbang mana yang terbuka berdasarkan nomor yang kamu bawa. Percabangan if-else adalah kuncinya.$q$,
 'beginner', 1, 10, 5,
 $q$Parameter angka: bilangan bulat (boleh 0 atau negatif).$q$, $q$Return string "genap" atau "ganjil" (huruf kecil).$q$,
 $q$def ganjil_genap(angka):
    # Tulis kode kamu di sini
    pass
$q$, $q$def ganjil_genap(angka):
    if angka % 2 == 0:
        return "genap"
    else:
        return "ganjil"
$q$,
 $q$Tepat! Gerbang Ganjil terbuka! Operator % menghasilkan sisa bagi. Jika sisa 0, bilangan genap.$q$, $q$Gunakan operator % untuk mengecek sisa bagi 2, lalu return "genap" atau "ganjil" (bukan print).$q$,
 ARRAY[$q$if$q$, $q$else$q$, $q$%$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-2-tantangan-2', $q$Menara Grade$q$, $q$Kamu menerima nilai ujian (integer). Buat fungsi grade(nilai) yang me-return lantai menara yang bisa kamu masuki:
>= 90 → "Grade A" (Lantai 4)
>= 80 → "Grade B" (Lantai 3)
>= 70 → "Grade C" (Lantai 2)
selain itu → "Grade D" (Lantai 1)$q$, $q$Di tengah PyVenture, kamu menemukan Menara Grade yang menjulang tinggi. Untuk naik ke puncak, kamu harus melewati empat lantai. Setiap lantai hanya bisa diakses jika nilai ujianmu memenuhi syarat tertentu. elif membantumu memilih lantai yang tepat.$q$,
 'beginner', 2, 10, 5,
 $q$Parameter nilai: bilangan bulat 0-100.$q$, $q$Return "Grade A", "Grade B", "Grade C", atau "Grade D".$q$,
 $q$def grade(nilai):
    # Tulis kode kamu di sini
    pass
$q$, $q$def grade(nilai):
    if nilai >= 90:
        return "Grade A"
    elif nilai >= 80:
        return "Grade B"
    elif nilai >= 70:
        return "Grade C"
    else:
        return "Grade D"
$q$,
 $q$Tepat! Kamu sampai di Lantai 3 (Grade B). Urutan pengecekan dari atas ke bawah sangat penting. 85 tidak ≥ 90, tapi ≥ 80, jadi Grade B.$q$, $q$Urutkan pengecekan dari nilai tertinggi (>= 90) ke terendah dengan if/elif/else, lalu return grade-nya.$q$,
 ARRAY[$q$elif$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-2-tantangan-3', $q$Lorong Angka Ajaib$q$, $q$Kamu berdiri di lorong ajaib. Buat fungsi deret(n) yang me-return list berisi angka 1 sampai n (berurutan), dibuat dengan for loop dan range() untuk melangkah dari pijakan ke pijakan. Jika n = 0, return list kosong [].$q$, $q$Di dalam kastel PyVenture, ada lorong ajaib dengan lima pijakan batu. Setiap pijakan diberi nomor. Untuk melewati lorong, kamu harus melangkah dari pijakan 1 sampai 5. for loop dan range() adalah kuncinya.$q$,
 'beginner', 3, 10, 5,
 $q$Parameter n: bilangan bulat ≥ 0.$q$, $q$Return list [1, 2, ..., n].$q$,
 $q$def deret(n):
    # Tulis kode kamu di sini
    pass
$q$, $q$def deret(n):
    hasil = []
    for i in range(1, n + 1):
        hasil.append(i)
    return hasil
$q$,
 $q$Tepat! Kamu berhasil melewati lorong! range(1, 6) menghasilkan 1, 2, 3, 4, 5. Angka 6 tidak termasuk.$q$, $q$Siapkan list kosong, isi dengan for i in range(1, n + 1) dan append(), lalu return list-nya.$q$,
 ARRAY[$q$for$q$, $q$range($q$, $q$return$q$]::text[], '{}'::text[]),
('modul-2-tantangan-4', $q$Ujian Kelulusan Kuil$q$, $q$Buat fungsi kelulusan(nilai, kehadiran) yang me-return "Lulus" jika nilai ≥ 75 dan kehadiran ≥ 80. Selain itu return "Tidak lulus".$q$, $q$Di puncak PyVenture, ada Kuil Kelulusan yang hanya menerima murid dengan nilai dan kehadiran memadai. Kamu harus lulus dua syarat sekaligus: nilai tinggi dan rajin hadir. Operator logika and adalah kuncinya.$q$,
 'intermediate', 4, 30, 15,
 $q$Parameter nilai: bilangan bulat.
Parameter kehadiran: bilangan bulat (persen).$q$, $q$Return "Lulus" atau "Tidak lulus".$q$,
 $q$def kelulusan(nilai, kehadiran):
    # Tulis kode kamu di sini
    pass
$q$, $q$def kelulusan(nilai, kehadiran):
    if nilai >= 75 and kehadiran >= 80:
        return "Lulus"
    else:
        return "Tidak lulus"
$q$,
 $q$Tepat! Kamu lulus ujian Kuil! and memastikan kedua kondisi harus True agar blok dijalankan.$q$, $q$Kedua syarat harus terpenuhi sekaligus: gabungkan dengan and, lalu return hasilnya.$q$,
 ARRAY[$q$and$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-2-tantangan-5', $q$Hitung Mundur Jam Pasir$q$, $q$Kamu menemukan jam pasir ajaib. Buat fungsi hitung_mundur(n) yang me-return list hitung mundur dari n sampai 1, menggunakan while loop. Jika n = 0, return list kosong [].$q$, $q$Di menara jam PyVenture, ada jam pasir ajaib yang menghitung mundur. Untuk mengaktifkannya, kamu harus menulis hitung mundur dari angka yang kamu masukkan sampai 1. while loop adalah kuncinya.$q$,
 'intermediate', 5, 30, 15,
 $q$Parameter n: bilangan bulat ≥ 0.$q$, $q$Return list [n, n-1, ..., 1].$q$,
 $q$def hitung_mundur(n):
    # Tulis kode kamu di sini
    pass
$q$, $q$def hitung_mundur(n):
    hasil = []
    while n > 0:
        hasil.append(n)
        n -= 1
    return hasil
$q$,
 $q$Tepat! Jam pasir aktif! n -= 1 wajib ada agar kondisi n > 0 akhirnya False dan loop berhenti.$q$, $q$Gunakan while n > 0, tambahkan n ke list, lalu kurangi n (n -= 1) agar tidak infinite loop.$q$,
 ARRAY[$q$while$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-2-tantangan-6', $q$Tabel Perkalian Kuil Kuno$q$, $q$Dinding batu menampilkan tabel perkalian. Buat fungsi tabel_perkalian(n) yang me-return tabel perkalian n × n sebagai list of list menggunakan nested loop. Baris ke-i berisi hasil i * j untuk j dari 1 sampai n.
Contoh: tabel_perkalian(3) → [[1, 2, 3], [2, 4, 6], [3, 6, 9]]$q$, $q$Di ruang terdalam PyVenture, ada dinding batu bertuliskan tabel perkalian kuno. Untuk membuka pintu rahasia, kamu harus mereproduksi tabel perkalian 1–3 menggunakan nested loop (loop di dalam loop).$q$,
 'advanced', 6, 50, 45,
 $q$Parameter n: bilangan bulat ≥ 1.$q$, $q$Return list of list berukuran n × n.$q$,
 $q$def tabel_perkalian(n):
    # Tulis kode kamu di sini
    pass
$q$, $q$def tabel_perkalian(n):
    tabel = []
    for i in range(1, n + 1):
        baris = []
        for j in range(1, n + 1):
            baris.append(i * j)
        tabel.append(baris)
    return tabel
$q$,
 $q$Tepat! Pintu rahasia terbuka! end=" " mencegah baris baru di setiap print, dan print() kosong setelah loop dalam membuat baris baru. Selamat, kamu resmi menjadi Logic Master! 🎉$q$, $q$Loop luar untuk baris (i), loop dalam untuk kolom (j). Buat list baris baru di setiap putaran loop luar.$q$,
 ARRAY[$q$for$q$, $q$return$q$]::text[], '{}'::text[])
) AS v(slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
       input_format, output_format, starter_code, solution_code,
       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns)
CROSS JOIN stages s
WHERE s.slug = 'modul-2'
ON CONFLICT (slug) DO UPDATE SET
    title = EXCLUDED.title, description = EXCLUDED.description, story = EXCLUDED.story,
    difficulty = EXCLUDED.difficulty, order_index = EXCLUDED.order_index, xp = EXCLUDED.xp,
    estimated_minutes = EXCLUDED.estimated_minutes,
    input_format = EXCLUDED.input_format, output_format = EXCLUDED.output_format,
    starter_code = EXCLUDED.starter_code, solution_code = EXCLUDED.solution_code,
    feedback_correct = EXCLUDED.feedback_correct, feedback_wrong = EXCLUDED.feedback_wrong,
    required_patterns = EXCLUDED.required_patterns, forbidden_patterns = EXCLUDED.forbidden_patterns,
    stage_id = EXCLUDED.stage_id, is_public = EXCLUDED.is_public, penalty_percent = EXCLUDED.penalty_percent;

-- Test case: hapus lalu isi ulang (tidak ada tabel lain yang merujuk ke test_cases).
DELETE FROM test_cases
WHERE exercise_id IN (SELECT id FROM exercises WHERE slug LIKE 'modul-2-tantangan-%');

INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, v.mode
FROM (VALUES
('modul-2-tantangan-1', 1, $q$ganjil_genap(4)$q$, $q$'genap'$q$, false, $q$4 habis dibagi 2 → genap.$q$, 'function'),
('modul-2-tantangan-1', 2, $q$ganjil_genap(7)$q$, $q$'ganjil'$q$, false, $q$7 bersisa 1 → ganjil.$q$, 'function'),
('modul-2-tantangan-1', 3, $q$ganjil_genap(0)$q$, $q$'genap'$q$, true, $q$0 termasuk genap.$q$, 'function'),
('modul-2-tantangan-1', 4, $q$ganjil_genap(-3)$q$, $q$'ganjil'$q$, true, $q$Bilangan negatif ganjil.$q$, 'function'),
('modul-2-tantangan-1', 5, $q$ganjil_genap(1000000)$q$, $q$'genap'$q$, true, $q$Bilangan besar genap.$q$, 'function'),
('modul-2-tantangan-2', 1, $q$grade(95)$q$, $q$'Grade A'$q$, false, $q$95 → Grade A.$q$, 'function'),
('modul-2-tantangan-2', 2, $q$grade(85)$q$, $q$'Grade B'$q$, false, $q$85 → Grade B (bukan A, karena 85 tidak ≥ 90).$q$, 'function'),
('modul-2-tantangan-2', 3, $q$grade(65)$q$, $q$'Grade D'$q$, true, $q$65 → Grade D.$q$, 'function'),
('modul-2-tantangan-2', 4, $q$grade(70)$q$, $q$'Grade C'$q$, true, $q$70 → Grade C (batas bawah).$q$, 'function'),
('modul-2-tantangan-2', 5, $q$grade(90)$q$, $q$'Grade A'$q$, true, $q$90 → Grade A (batas bawah).$q$, 'function'),
('modul-2-tantangan-2', 6, $q$grade(80)$q$, $q$'Grade B'$q$, true, $q$80 → Grade B (batas bawah).$q$, 'function'),
('modul-2-tantangan-3', 1, $q$deret(5)$q$, $q$[1, 2, 3, 4, 5]$q$, false, $q$n = 5 → [1, 2, 3, 4, 5].$q$, 'function'),
('modul-2-tantangan-3', 2, $q$deret(3)$q$, $q$[1, 2, 3]$q$, false, $q$n = 3 → [1, 2, 3].$q$, 'function'),
('modul-2-tantangan-3', 3, $q$deret(1)$q$, $q$[1]$q$, true, $q$n = 1 → [1].$q$, 'function'),
('modul-2-tantangan-3', 4, $q$deret(0)$q$, $q$[]$q$, true, $q$n = 0 → list kosong.$q$, 'function'),
('modul-2-tantangan-3', 5, $q$deret(8)$q$, $q$[1, 2, 3, 4, 5, 6, 7, 8]$q$, true, $q$n = 8.$q$, 'function'),
('modul-2-tantangan-4', 1, $q$kelulusan(80, 85)$q$, $q$'Lulus'$q$, false, $q$Nilai dan kehadiran cukup → Lulus.$q$, 'function'),
('modul-2-tantangan-4', 2, $q$kelulusan(80, 70)$q$, $q$'Tidak lulus'$q$, false, $q$Kehadiran kurang → Tidak lulus.$q$, 'function'),
('modul-2-tantangan-4', 3, $q$kelulusan(60, 90)$q$, $q$'Tidak lulus'$q$, true, $q$Nilai kurang → Tidak lulus.$q$, 'function'),
('modul-2-tantangan-4', 4, $q$kelulusan(75, 80)$q$, $q$'Lulus'$q$, true, $q$Tepat di batas → Lulus.$q$, 'function'),
('modul-2-tantangan-4', 5, $q$kelulusan(100, 79)$q$, $q$'Tidak lulus'$q$, true, $q$Kehadiran kurang 1% → Tidak lulus.$q$, 'function'),
('modul-2-tantangan-5', 1, $q$hitung_mundur(3)$q$, $q$[3, 2, 1]$q$, false, $q$n = 3 → [3, 2, 1].$q$, 'function'),
('modul-2-tantangan-5', 2, $q$hitung_mundur(5)$q$, $q$[5, 4, 3, 2, 1]$q$, false, $q$n = 5 → [5, 4, 3, 2, 1].$q$, 'function'),
('modul-2-tantangan-5', 3, $q$hitung_mundur(1)$q$, $q$[1]$q$, true, $q$n = 1 → [1].$q$, 'function'),
('modul-2-tantangan-5', 4, $q$hitung_mundur(0)$q$, $q$[]$q$, true, $q$n = 0 → list kosong.$q$, 'function'),
('modul-2-tantangan-5', 5, $q$hitung_mundur(7)$q$, $q$[7, 6, 5, 4, 3, 2, 1]$q$, true, $q$n = 7.$q$, 'function'),
('modul-2-tantangan-6', 1, $q$tabel_perkalian(3)$q$, $q$[[1, 2, 3], [2, 4, 6], [3, 6, 9]]$q$, false, $q$Tabel 3 × 3.$q$, 'function'),
('modul-2-tantangan-6', 2, $q$tabel_perkalian(2)$q$, $q$[[1, 2], [2, 4]]$q$, false, $q$Tabel 2 × 2.$q$, 'function'),
('modul-2-tantangan-6', 3, $q$tabel_perkalian(1)$q$, $q$[[1]]$q$, true, $q$Tabel 1 × 1.$q$, 'function'),
('modul-2-tantangan-6', 4, $q$tabel_perkalian(4)$q$, $q$[[1, 2, 3, 4], [2, 4, 6, 8], [3, 6, 9, 12], [4, 8, 12, 16]]$q$, true, $q$Tabel 4 × 4.$q$, 'function'),
('modul-2-tantangan-6', 5, $q$tabel_perkalian(5)$q$, $q$[[1, 2, 3, 4, 5], [2, 4, 6, 8, 10], [3, 6, 9, 12, 15], [4, 8, 12, 16, 20], [5, 10, 15, 20, 25]]$q$, true, $q$Tabel 5 × 5.$q$, 'function')
) AS v(slug, pos, input, expected, hidden, descr, mode)
JOIN exercises e ON e.slug = v.slug;

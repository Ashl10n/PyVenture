
-- Seed Latihan Soal Modul 3 (mode fungsi: dinilai dari nilai return): 6 tantangan (3 Easy 10 poin, 2 Medium 30 poin, 1 Hard 50 poin)
-- Sumber: LATIHAN TEST CASE MODUL 3. Aman dijalankan ulang. Jalankan setelah stage3.sql.
-- difficulty: beginner = Easy, intermediate = Medium, advanced = Hard. xp = poin maksimal.
-- Butuh migrasi 012 (match_mode 'function'). input test = pemanggilan, expected = nilai return.


INSERT INTO exercises (slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
                       input_format, output_format, starter_code, solution_code,
                       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns,
                       stage_id, is_public, penalty_percent)
SELECT v.*, s.id, true, 30
FROM (VALUES
('modul-3-tantangan-1', $q$Peti Harta Karun List$q$, $q$Di dalam peti ada sebuah list. Buat fungsi ujung_peti(isi) yang me-return list berisi dua elemen: elemen pertama (indeks 0) dan elemen terakhir (indeks negatif) dari isi.
Contoh: ujung_peti(["apel", "jeruk", "mangga", "nanas"]) → ["apel", "nanas"]$q$, $q$Di PyVenture, kamu memasuki ruangan pertama Kuil Struktur Data. Di tengah ruangan, ada peti harta karun berisi daftar barang. Penjaga ruangan berkata, "Untuk membuka peti, ambil barang pertama dan terakhir dari daftar ini!" Kamu harus memahami cara mengakses elemen List berdasarkan indeks.$q$,
 'beginner', 1, 10, 5,
 $q$Parameter isi: list berisi minimal 1 elemen.$q$, $q$Return list [elemen pertama, elemen terakhir].$q$,
 $q$def ujung_peti(isi):
    # Tulis kode kamu di sini
    pass
$q$, $q$def ujung_peti(isi):
    return [isi[0], isi[-1]]
$q$,
 $q$Tepat! Peti terbuka! Indeks 0 mengambil elemen pertama, indeks -1 mengambil elemen terakhir dari kanan. Pintu ke ruangan berikutnya terbuka!$q$, $q$Elemen pertama ada di indeks [0], elemen terakhir di indeks [-1].$q$,
 ARRAY[$q$[0]$q$, $q$[-1]$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-3-tantangan-2', $q$Mengiris Gulungan Kuno (Slicing)$q$, $q$Gulungan kuno berisi sebuah list angka. Buat fungsi iris_gulungan(angka) yang me-return elemen dari indeks 1 sampai 4 menggunakan slicing [1:5].
Contoh: iris_gulungan([1, 2, 3, 4, 5, 6, 7]) → [2, 3, 4, 5]$q$, $q$Setelah membuka peti, kamu berjalan ke ruangan kedua di PyVenture. Di sana ada gulungan kuno berisi urutan angka. Penjaga ruangan berkata, "Untuk membaca bagian tengah gulungan, gunakan slicing! Ingat, batas akhir tidak termasuk!"$q$,
 'beginner', 2, 10, 5,
 $q$Parameter angka: list angka.$q$, $q$Return list hasil slicing angka[1:5].$q$,
 $q$def iris_gulungan(angka):
    # Tulis kode kamu di sini
    pass
$q$, $q$def iris_gulungan(angka):
    return angka[1:5]
$q$,
 $q$Tepat! Gulungan terbaca! angka[1:5] mengambil indeks 1, 2, 3, 4; indeks 5 tidak termasuk. Kamu berhasil melewati Ruangan Kedua di PyVenture.$q$, $q$Gunakan slicing [1:5]: indeks awal 1 ikut, indeks akhir 5 tidak ikut.$q$,
 ARRAY[$q$[1:5]$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-3-tantangan-3', $q$Kuil Kristal (Set)$q$, $q$Kamu menemukan sekumpulan kristal angka dalam sebuah list, banyak yang kembar. Buat fungsi kristal_unik(angka) yang me-return Set berisi kristal unik (duplikat otomatis hilang).
Contoh: kristal_unik([1, 2, 2, 3, 3, 3]) → {1, 2, 3}$q$, $q$Kamu tiba di Kuil Kristal, ruangan ketiga di PyVenture. Di sini ada banyak kristal ajaib, tapi setiap jenis kristal hanya boleh ada satu. Penjaga kuil berkata, "Kristal kembar akan otomatis menghilang. Itulah kekuatan Set!"$q$,
 'beginner', 3, 10, 5,
 $q$Parameter angka: list angka (boleh ada duplikat, boleh kosong).$q$, $q$Return Set berisi angka unik.$q$,
 $q$def kristal_unik(angka):
    # Tulis kode kamu di sini
    pass
$q$, $q$def kristal_unik(angka):
    return set(angka)
$q$,
 $q$Tepat! Kristal kembar menghilang! Set otomatis menghapus duplikat; {1, 2, 2, 3, 3, 3} menjadi {1, 2, 3}. Kamu berhasil melewati Kuil Kristal di PyVenture.$q$, $q$Ubah list menjadi Set dengan set(). Yang di-return harus Set, bukan list.$q$,
 ARRAY[$q$set($q$, $q$return$q$]::text[], '{}'::text[]),
('modul-3-tantangan-4', $q$Gudang Tua (List Method)$q$, $q$Di gudang ada sebuah list angka. Buat fungsi rapikan_gudang(angka, baru, buang) yang melakukan langkah berikut secara berurutan, lalu me-return list hasil akhirnya:
1. Tambahkan baru dengan append().
2. Urutkan list dengan sort().
3. Hapus angka buang dengan remove() (hanya kemunculan pertama).
Contoh: rapikan_gudang([3, 1, 2], 4, 1) → [2, 3, 4]$q$, $q$Kamu memasuki Gudang Tua, ruangan keempat di PyVenture. Di sini barang-barang berserakan dan harus dirapikan. Penjaga gudang berkata, "Tambahkan barang baru, urutkan, lalu buang yang tidak perlu! Gunakan append(), sort(), dan remove()."$q$,
 'intermediate', 4, 30, 15,
 $q$Parameter angka: list angka.
Parameter baru: angka yang ditambahkan.
Parameter buang: angka yang dihapus (pasti ada di list setelah ditambah).$q$, $q$Return list setelah append → sort → remove.$q$,
 $q$def rapikan_gudang(angka, baru, buang):
    # Tulis kode kamu di sini
    pass
$q$, $q$def rapikan_gudang(angka, baru, buang):
    angka.append(baru)
    angka.sort()
    angka.remove(buang)
    return angka
$q$,
 $q$Tepat! Gudang rapi! append(4) → [3, 1, 2, 4], sort() → [1, 2, 3, 4], remove(1) → [2, 3, 4]. Kamu berhasil melewati Gudang Tua di PyVenture.$q$, $q$Ikuti urutan: append() → sort() → remove(), lalu return list-nya.$q$,
 ARRAY[$q$append($q$, $q$sort($q$, $q$remove($q$, $q$return$q$]::text[], '{}'::text[]),
('modul-3-tantangan-5', $q$Perpustakaan Ajaib (Dictionary get())$q$, $q$Buku catatan berisi sebuah dictionary biodata yang pasti punya key "nama", tapi belum tentu punya key "kota". Buat fungsi baca_catatan(biodata) yang me-return list berisi dua nilai: nilai "nama" (ambil dengan []) dan nilai "kota" (ambil dengan get(), hasilnya None jika key tidak ada).
Contoh: baca_catatan({"nama": "Budi", "umur": 20}) → ["Budi", None]$q$, $q$Kamu memasuki Perpustakaan Ajaib, ruangan kelima di PyVenture. Di sini ada buku catatan yang menyimpan data dalam pasangan key-value. Penjaga perpustakaan berkata, "Jika kamu mencari data yang tidak ada, buku tidak akan error, ia hanya mengembalikan None. Gunakan get()!"$q$,
 'intermediate', 5, 30, 15,
 $q$Parameter biodata: dictionary yang punya key "nama".$q$, $q$Return list [nama, kota atau None].$q$,
 $q$def baca_catatan(biodata):
    # Tulis kode kamu di sini
    pass
$q$, $q$def baca_catatan(biodata):
    return [biodata["nama"], biodata.get("kota")]
$q$,
 $q$Tepat! Buku catatan tidak error! get("kota") mengembalikan None karena key tidak ada, tanpa error. Kamu berhasil melewati Perpustakaan Ajaib di PyVenture.$q$, $q$Akses biodata["kota"] langsung akan error jika key tidak ada. Gunakan biodata.get("kota").$q$,
 ARRAY[$q$.get($q$, $q$return$q$]::text[], '{}'::text[]),
('modul-3-tantangan-6', $q$Operasi Himpunan Set (Union & Intersection)$q$, $q$Pintu kiri dan pintu kanan masing-masing menyimpan sebuah Set. Buat fungsi gabung_pintu(a, b) yang me-return list berisi dua Set: hasil union (a | b) dan hasil intersection (a & b).
Contoh: gabung_pintu({1, 2, 3}, {3, 4, 5}) → [{1, 2, 3, 4, 5}, {3}]$q$, $q$Inilah tantangan terakhir di PyVenture Struktur Data! Kamu tiba di Gerbang Terakhir. Di depanmu ada dua pintu ajaib: Pintu Kiri dan Pintu Kanan, masing-masing punya daftar kunci. Untuk membuka gerbang, kamu harus menggabungkan semua kunci (union) dan menemukan kunci yang sama di kedua pintu (intersection).$q$,
 'advanced', 6, 50, 45,
 $q$Parameter a: Set angka.
Parameter b: Set angka.$q$, $q$Return list [a | b, a & b].$q$,
 $q$def gabung_pintu(a, b):
    # Tulis kode kamu di sini
    pass
$q$, $q$def gabung_pintu(a, b):
    return [a | b, a & b]
$q$,
 $q$Tepat! Kedua gerbang terbuka! | menggabungkan semua elemen unik, & mengambil irisan (elemen yang sama di kedua set). Selamat, kamu resmi menjadi Data Architect! 🎉$q$, $q$Union memakai operator |, intersection memakai operator &.$q$,
 ARRAY[$q$|$q$, $q$&$q$, $q$return$q$]::text[], '{}'::text[])
) AS v(slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
       input_format, output_format, starter_code, solution_code,
       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns)
CROSS JOIN stages s
WHERE s.slug = 'modul-3'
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
WHERE exercise_id IN (SELECT id FROM exercises WHERE slug LIKE 'modul-3-tantangan-%');

INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, v.mode
FROM (VALUES
('modul-3-tantangan-1', 1, $q$ujung_peti(["apel", "jeruk", "mangga", "nanas"])$q$, $q$['apel', 'nanas']$q$, false, $q$Elemen pertama apel, terakhir nanas.$q$, 'function'),
('modul-3-tantangan-1', 2, $q$ujung_peti([10, 20, 30])$q$, $q$[10, 30]$q$, false, $q$List angka.$q$, 'function'),
('modul-3-tantangan-1', 3, $q$ujung_peti(["x"])$q$, $q$['x', 'x']$q$, true, $q$List satu elemen: pertama = terakhir.$q$, 'function'),
('modul-3-tantangan-1', 4, $q$ujung_peti(["a", "b"])$q$, $q$['a', 'b']$q$, true, $q$List dua elemen.$q$, 'function'),
('modul-3-tantangan-1', 5, $q$ujung_peti([True, None, 3.5, "z"])$q$, $q$[True, 'z']$q$, true, $q$Isi campuran.$q$, 'function'),
('modul-3-tantangan-2', 1, $q$iris_gulungan([1, 2, 3, 4, 5, 6, 7])$q$, $q$[2, 3, 4, 5]$q$, false, $q$Ambil indeks 1 sampai 4.$q$, 'function'),
('modul-3-tantangan-2', 2, $q$iris_gulungan([10, 20, 30, 40, 50, 60])$q$, $q$[20, 30, 40, 50]$q$, false, $q$List lain.$q$, 'function'),
('modul-3-tantangan-2', 3, $q$iris_gulungan([1, 2])$q$, $q$[2]$q$, true, $q$List pendek: hanya indeks 1 yang ada.$q$, 'function'),
('modul-3-tantangan-2', 4, $q$iris_gulungan([9, 8, 7, 6, 5, 4])$q$, $q$[8, 7, 6, 5]$q$, true, $q$Batas akhir tidak termasuk.$q$, 'function'),
('modul-3-tantangan-2', 5, $q$iris_gulungan([])$q$, $q$[]$q$, true, $q$List kosong → list kosong.$q$, 'function'),
('modul-3-tantangan-3', 1, $q$kristal_unik([1, 2, 2, 3, 3, 3])$q$, $q${1, 2, 3}$q$, false, $q$Duplikat hilang.$q$, 'function'),
('modul-3-tantangan-3', 2, $q$kristal_unik([5, 5, 5])$q$, $q${5}$q$, false, $q$Semua kembar → satu elemen.$q$, 'function'),
('modul-3-tantangan-3', 3, $q$kristal_unik([])$q$, $q$set()$q$, true, $q$List kosong → set kosong.$q$, 'function'),
('modul-3-tantangan-3', 4, $q$kristal_unik([4, 1, 4, 2])$q$, $q${1, 2, 4}$q$, true, $q$Urutan tidak penting di Set.$q$, 'function'),
('modul-3-tantangan-3', 5, $q$kristal_unik([7, -7, 7])$q$, $q${-7, 7}$q$, true, $q$Angka negatif berbeda dengan positif.$q$, 'function'),
('modul-3-tantangan-4', 1, $q$rapikan_gudang([3, 1, 2], 4, 1)$q$, $q$[2, 3, 4]$q$, false, $q$Contoh dari soal.$q$, 'function'),
('modul-3-tantangan-4', 2, $q$rapikan_gudang([5, 9], 7, 9)$q$, $q$[5, 7]$q$, false, $q$Angka baru di tengah.$q$, 'function'),
('modul-3-tantangan-4', 3, $q$rapikan_gudang([2, 2, 1], 3, 2)$q$, $q$[1, 2, 3]$q$, true, $q$remove() hanya menghapus kemunculan pertama.$q$, 'function'),
('modul-3-tantangan-4', 4, $q$rapikan_gudang([10], 0, 10)$q$, $q$[0]$q$, true, $q$Angka lama dihapus.$q$, 'function'),
('modul-3-tantangan-4', 5, $q$rapikan_gudang([], 5, 5)$q$, $q$[]$q$, true, $q$Gudang kosong.$q$, 'function'),
('modul-3-tantangan-5', 1, $q$baca_catatan({"nama": "Budi", "umur": 20})$q$, $q$['Budi', None]$q$, false, $q$Tidak ada kota → None.$q$, 'function'),
('modul-3-tantangan-5', 2, $q$baca_catatan({"nama": "Ani", "kota": "Bandung"})$q$, $q$['Ani', 'Bandung']$q$, false, $q$Ada kota.$q$, 'function'),
('modul-3-tantangan-5', 3, $q$baca_catatan({"nama": "Citra", "umur": 19, "kota": "Medan"})$q$, $q$['Citra', 'Medan']$q$, true, $q$Ada kota.$q$, 'function'),
('modul-3-tantangan-5', 4, $q$baca_catatan({"nama": "Dodi"})$q$, $q$['Dodi', None]$q$, true, $q$Hanya nama.$q$, 'function'),
('modul-3-tantangan-5', 5, $q$baca_catatan({"kota": "Bali", "nama": "Eka"})$q$, $q$['Eka', 'Bali']$q$, true, $q$Urutan key berbeda.$q$, 'function'),
('modul-3-tantangan-6', 1, $q$gabung_pintu({1, 2, 3}, {3, 4, 5})$q$, $q$[{1, 2, 3, 4, 5}, {3}]$q$, false, $q$Contoh dari soal.$q$, 'function'),
('modul-3-tantangan-6', 2, $q$gabung_pintu({1, 2}, {3})$q$, $q$[{1, 2, 3}, set()]$q$, false, $q$Tidak ada irisan → set().$q$, 'function'),
('modul-3-tantangan-6', 3, $q$gabung_pintu({7}, {7})$q$, $q$[{7}, {7}]$q$, true, $q$Set yang sama.$q$, 'function'),
('modul-3-tantangan-6', 4, $q$gabung_pintu(set(), {1})$q$, $q$[{1}, set()]$q$, true, $q$Salah satu kosong.$q$, 'function'),
('modul-3-tantangan-6', 5, $q$gabung_pintu({1, 2, 3, 4}, {2, 4, 6})$q$, $q$[{1, 2, 3, 4, 6}, {2, 4}]$q$, true, $q$Irisan lebih dari satu elemen.$q$, 'function')
) AS v(slug, pos, input, expected, hidden, descr, mode)
JOIN exercises e ON e.slug = v.slug;

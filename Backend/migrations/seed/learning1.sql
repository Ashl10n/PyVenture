
-- Seed Latihan Soal Modul 1: 6 tantangan (3 Easy 10 poin, 2 Medium 30 poin, 1 Hard 50 poin)
-- Sumber: LATIHAN TEST CASE MODUL 1. Aman dijalankan ulang. Jalankan setelah stage1.sql.
-- difficulty: beginner = Easy, intermediate = Medium, advanced = Hard. xp = poin maksimal.


INSERT INTO exercises (slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
                       input_format, output_format, starter_code, solution_code,
                       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns,
                       stage_id, is_public, penalty_percent)
SELECT v.*, s.id, true, 30
FROM (VALUES
('modul-1-tantangan-1', $q$Sapaan Pertama$q$, $q$Kamu berdiri di depan gerbang PyVenture. Penjaga gerbang hanya mau membuka pintu jika kamu menyapa dengan benar. Buat program yang mencetak teks Halo, Python! ke layar. Pastikan teks diapit oleh tanda kutip.$q$, $q$Petualanganmu di PyVenture dimulai! Sebelum memasuki dunia Python, kamu harus memperkenalkan diri kepada penjaga gerbang. Gunakan print() untuk menampilkan pesan pertamamu.$q$,
 'beginner', 1, 10, 5,
 $q$(Tidak ada input)$q$, $q$Halo, Python!$q$,
 $q$# Tulis kode kamu di bawah ini
$q$, $q$print("Halo, Python!")
$q$,
 $q$Tepat! Gerbang PyVenture terbuka! print() menampilkan teks ke layar. Teks harus diapit tanda kutip.$q$, $q$Teks harus diapit tanda kutip dan dimasukkan ke dalam print().$q$,
 ARRAY[$q$print($q$]::text[], '{}'::text[]),
('modul-1-tantangan-2', $q$Mencetak Tiga Baris$q$, $q$Di sepanjang jalur, ada tiga papan petunjuk yang harus kamu baca: Baris pertama, Baris kedua, dan Baris ketiga. Cetak ketiga baris tersebut secara berurutan menggunakan print().$q$, $q$Setelah masuk gerbang, kamu menemukan tiga papan petunjuk di jalur PyVenture. Setiap petunjuk harus dibaca berurutan. print() otomatis menambahkan baris baru di akhir output.$q$,
 'beginner', 2, 10, 5,
 $q$(Tidak ada input)$q$, $q$Baris pertama
Baris kedua
Baris ketiga$q$,
 $q$# Tulis kode kamu di bawah ini
$q$, $q$print("Baris pertama")
print("Baris kedua")
print("Baris ketiga")
$q$,
 $q$Betul! Setiap print() mencetak satu baris baru secara otomatis. Kamu berhasil membaca ketiga petunjuk.$q$, $q$Tiap print() menghasilkan baris baru.$q$,
 ARRAY[$q$print($q$]::text[], '{}'::text[]),
('modul-1-tantangan-3', $q$Kalkulator Pertama$q$, $q$Batu ajaib itu bertanya: "Berapakah hasil dari 2 + 3?" Cetak hasil dari operasi penjumlahan 2 + 3 ke layar menggunakan print().$q$, $q$Di tengah perjalanan, kamu menemukan sebuah batu ajaib yang bisa menghitung. Untuk melewatinya, kamu harus menjawab teka-teki matematika. Python bisa melakukan perhitungan langsung di dalam print().$q$,
 'beginner', 3, 10, 5,
 $q$(Tidak ada input)$q$, $q$5$q$,
 $q$# Tulis kode kamu di bawah ini
$q$, $q$print(2 + 3)
$q$,
 $q$Tepat! Batu ajaib membuka jalan. Python bisa menghitung langsung di dalam print().$q$, $q$Ekspresi 2 + 3 dievaluasi dulu menjadi 5, lalu dicetak.$q$,
 ARRAY[$q$+$q$]::text[], ARRAY[$q$print("5")$q$, $q$print('5')$q$, $q$print(5)$q$]::text[]),
('modul-1-tantangan-4', $q$Merangkai Kata$q$, $q$Penduduk desa itu berkata, "Namaku Budi." Bantu dia mencetak teks Nama: dan Budi dalam satu baris dengan pemisah spasi, menggunakan satu print() dengan dua argumen.$q$, $q$Di sebuah desa PyVenture, kamu bertemu seorang penduduk yang meminta bantuan. Ia ingin memperkenalkan dirinya, tapi lupa cara merangkai kata. print() dapat menerima lebih dari satu argumen sekaligus, dan Python otomatis memberi spasi di antaranya.$q$,
 'intermediate', 4, 30, 15,
 $q$(Tidak ada input)$q$, $q$Nama: Budi$q$,
 $q$# Tulis kode kamu di bawah ini
$q$, $q$print("Nama:", "Budi")
$q$,
 $q$Tepat! Penduduk desa senang. print() bisa menerima beberapa argumen sekaligus, dan otomatis memberi spasi di antaranya.$q$, $q$Tanpa koma, teks akan menempel; print() menambahkan spasi otomatis antar argumen.$q$,
 ARRAY[$q$,$q$]::text[], ARRAY[$q$print("Nama: Budi")$q$]::text[]),
('modul-1-tantangan-5', $q$Menggabungkan Teks dan Angka$q$, $q$Pedagang itu berkata, "Aku punya barang bernama Buku dengan harga 5000." Diketahui variabel barang = "Buku" dan harga = 5000. Cetaklah kalimat Buku harganya 5000 menggunakan satu perintah print(). Kamu tidak bisa langsung menggabungkan teks dan angka dengan +.$q$, $q$Di pasar PyVenture, seorang pedagang ingin menampilkan harga barang dagangannya. Ia punya dua data: nama barang (teks) dan harga (angka). Tantangan ini menguji caramu menggabungkan tipe data berbeda.$q$,
 'intermediate', 5, 30, 15,
 $q$(Tidak ada input)$q$, $q$Buku harganya 5000$q$,
 $q$# Tulis kode kamu di bawah ini
$q$, $q$barang = "Buku"
harga = 5000
print(barang, "harganya", harga)
$q$,
 $q$Tepat! Pedagang itu tersenyum. print() bisa menerima tipe data yang berbeda selama dipisahkan dengan koma.$q$, $q$Jika menggunakan +, kamu akan mendapat error karena tidak bisa menjumlahkan string dan integer.$q$,
 ARRAY[$q$barang$q$, $q$harga$q$]::text[], ARRAY[$q$print("Buku harganya 5000")$q$]::text[]),
('modul-1-tantangan-6', $q$Kalkulator Total Belanja$q$, $q$Seorang pelanggan datang ke toko ajaib. Bantu penjaga toko menghitung total belanjanya:
1. Minta user memasukkan nama barang menggunakan input() dan simpan di variabel nama_barang.
2. Minta user memasukkan harga satuan menggunakan input() dan simpan di variabel harga_satuan. Ingat: ubah menjadi integer dengan int().
3. Minta user memasukkan jumlah beli menggunakan input() dan simpan di variabel jumlah_beli. Ubah juga menjadi integer.
4. Hitung total harga (harga_satuan * jumlah_beli) dan simpan di variabel total_harga.
5. Cetak kalimat dengan format: Total untuk <jumlah_beli> <nama_barang> adalah <total_harga>$q$, $q$Inilah ujian terakhir di PyVenture! Kamu tiba di sebuah toko ajaib yang menjual berbagai barang. Sebagai penjaga toko, kamu harus menghitung total belanja pelanggan. Tantangan ini menguji pemahamanmu tentang variabel, operator aritmatika, konversi tipe data, dan cara mencetak gabungan teks dengan hasil perhitungan.$q$,
 'advanced', 6, 50, 45,
 $q$Baris 1: nama barang
Baris 2: harga satuan (bilangan bulat)
Baris 3: jumlah beli (bilangan bulat)$q$, $q$Total untuk <jumlah_beli> <nama_barang> adalah <total_harga>$q$,
 $q$# Tulis kode kamu di bawah ini
$q$, $q$nama_barang = input()
harga_satuan = int(input())
jumlah_beli = int(input())
total_harga = harga_satuan * jumlah_beli
print("Total untuk", jumlah_beli, nama_barang, "adalah", total_harga)
$q$,
 $q$Tepat! Kamu berhasil menyelesaikan ujian terakhir PyVenture! Kamu menerima input, mengonversinya, menghitung total, dan menggabungkannya dalam satu kalimat. Selamat, kamu resmi menjadi Python Pioneer! 🎉$q$, $q$Jangan lupa pakai int() agar input berupa angka bisa dihitung.$q$,
 ARRAY[$q$int(input())$q$]::text[], '{}'::text[])
) AS v(slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
       input_format, output_format, starter_code, solution_code,
       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns)
CROSS JOIN stages s
WHERE s.slug = 'modul-1'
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
WHERE exercise_id IN (SELECT id FROM exercises WHERE slug LIKE 'modul-1-tantangan-%');

INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, v.mode
FROM (VALUES
('modul-1-tantangan-1', 1, $q$$q$, $q$Halo, Python!$q$, false, $q$Output harus mengandung string Halo, Python!$q$, 'exact'),
('modul-1-tantangan-1', 2, $q$$q$, $q$Halo, Python!$q$, true, $q$Output harus persis sama (tanpa spasi ekstra).$q$, 'exact'),
('modul-1-tantangan-1', 3, $q$$q$, $q$Halo, Python!$q$, true, $q$Program tidak boleh error (Syntax Error).$q$, 'exact'),
('modul-1-tantangan-2', 1, $q$$q$, $q$Baris pertama
Baris kedua
Baris ketiga$q$, false, $q$Output baris 1 = Baris pertama.$q$, 'exact'),
('modul-1-tantangan-2', 2, $q$$q$, $q$Baris pertama
Baris kedua
Baris ketiga$q$, true, $q$Output baris 2 = Baris kedua.$q$, 'exact'),
('modul-1-tantangan-2', 3, $q$$q$, $q$Baris pertama
Baris kedua
Baris ketiga$q$, true, $q$Output baris 3 = Baris ketiga.$q$, 'exact'),
('modul-1-tantangan-3', 1, $q$$q$, $q$5$q$, false, $q$Output 5.$q$, 'exact'),
('modul-1-tantangan-3', 2, $q$$q$, $q$5$q$, true, $q$Tidak boleh menulis manual print("5") (harus ekspresi matematika).$q$, 'exact'),
('modul-1-tantangan-3', 3, $q$$q$, $q$5$q$, true, $q$Tidak ada error.$q$, 'exact'),
('modul-1-tantangan-4', 1, $q$$q$, $q$Nama: Budi$q$, false, $q$Output Nama: Budi.$q$, 'exact'),
('modul-1-tantangan-4', 2, $q$$q$, $q$Nama: Budi$q$, true, $q$Output tidak boleh Nama:Budi (tanpa spasi).$q$, 'exact'),
('modul-1-tantangan-4', 3, $q$$q$, $q$Nama: Budi$q$, true, $q$Harus menggunakan koma di dalam print().$q$, 'exact'),
('modul-1-tantangan-5', 1, $q$$q$, $q$Buku harganya 5000$q$, false, $q$Output Buku harganya 5000.$q$, 'exact'),
('modul-1-tantangan-5', 2, $q$$q$, $q$Buku harganya 5000$q$, true, $q$Wajib menggunakan variabel barang dan harga.$q$, 'exact'),
('modul-1-tantangan-5', 3, $q$$q$, $q$Buku harganya 5000$q$, true, $q$Tidak boleh menulis manual print("Buku harganya 5000").$q$, 'exact'),
('modul-1-tantangan-6', 1, $q$Pensil
3000
4$q$, $q$Total untuk 4 Pensil adalah 12000$q$, false, $q$Input Pensil, 3000, 4 → Output Total untuk 4 Pensil adalah 12000.$q$, 'exact'),
('modul-1-tantangan-6', 2, $q$Buku
5000
2$q$, $q$Total untuk 2 Buku adalah 10000$q$, false, $q$Input Buku, 5000, 2 → Output Total untuk 2 Buku adalah 10000.$q$, 'exact'),
('modul-1-tantangan-6', 3, $q$Penghapus
1500
3$q$, $q$Total untuk 3 Penghapus adalah 4500$q$, true, $q$Wajib menggunakan int(input()) untuk konversi.$q$, 'exact')
) AS v(slug, pos, input, expected, hidden, descr, mode)
JOIN exercises e ON e.slug = v.slug;

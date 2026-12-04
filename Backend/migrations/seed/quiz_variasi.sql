-- Seed variasi kuis Modul 1-6: soal CHECKBOX (kind 'multiple', pilih semua yang benar) dan
-- soal DRAG & DROP (kind 'order', susun urutan). Butuh migrasi 017 dan stage1-6.sql.
-- Aman dijalankan ulang. Posisi 101+ supaya tidak bentrok dengan soal pilihan ganda (1, 2, 3, ...).
-- Setiap percobaan kuis otomatis memuat 1 soal checkbox + 1 soal susun urutan (diundi dari soal di
-- bawah), sisanya pilihan ganda. Jumlah soal per percobaan & syarat lulus tetap (5 soal, lulus >= 3).
--
-- Menambah soal sendiri:
--   multiple: beri is_correct = true pada SEMUA pilihan yang benar (minimal 1), sort_order NULL.
--   order   : is_correct = false, sort_order = urutan benar (1, 2, 3, ...). Pilihan ditampilkan teracak.

INSERT INTO quiz_questions (stage_id, position, kind, question, code_snippet, explanation, points, is_active)
SELECT s.id, v.pos, v.kind, v.question, v.code_snippet, v.explanation, 2, true
FROM (VALUES
-- ---------- Modul 1: Python Dasar ----------
('modul-1', 101, 'multiple', $q$Manakah nama variabel yang VALID di Python? (pilih semua yang benar)$q$, $q$$q$,
 $q$Nama variabel boleh diawali huruf atau garis bawah (_), tidak boleh diawali angka, dan tidak boleh mengandung tanda minus (-).$q$),
('modul-1', 102, 'multiple', $q$Manakah yang menghasilkan nilai bertipe str (string)? (pilih semua yang benar)$q$, $q$$q$,
 $q$Apa pun yang diapit tanda kutip adalah string, termasuk "25" dan 'True'. input() juga selalu menghasilkan string.$q$),
('modul-1', 103, 'order', $q$Susun baris kode berikut agar program meminta umur, lalu mencetak umur tahun depan.$q$, $q$$q$,
 $q$Ambil input dulu, ubah ke int (karena input() menghasilkan string), hitung, baru cetak hasilnya.$q$),
('modul-1', 104, 'order', $q$Urutkan langkah yang dikerjakan Python saat menghitung ekspresi ini (dari yang pertama dikerjakan).$q$, $q$print(2 + 3 * 4 ** 2)$q$,
 $q$Pangkat (**) dikerjakan lebih dulu, lalu perkalian, lalu penjumlahan, dan terakhir hasilnya dicetak.$q$),
-- ---------- Modul 2: Struktur Kontrol ----------
('modul-2', 101, 'multiple', $q$Nilai manakah yang dianggap False oleh if? (pilih semua yang benar)$q$, $q$$q$,
 $q$0, string kosong "", dan list kosong [] dianggap False. "0" adalah string berisi satu karakter dan -1 bukan nol, jadi keduanya True.$q$),
('modul-2', 102, 'multiple', $q$Kode mana yang mencetak angka 1 sampai 5? (pilih semua yang benar)$q$, $q$$q$,
 $q$range(1, 6) menghasilkan 1-5 (batas akhir tidak ikut). range(5) dimulai dari 0, dan range(1, 5) berhenti di 4.$q$),
('modul-2', 103, 'order', $q$Susun kode berikut: cetak "Lulus" jika nilai >= 75, "Remedial" jika >= 60, selain itu "Gagal".$q$, $q$$q$,
 $q$if dicek pertama, elif hanya dicek jika if False, dan else menangkap sisanya. Isi tiap cabang ditulis menjorok di bawahnya.$q$),
('modul-2', 104, 'order', $q$Urutkan cara kerja perulangan while berikut.$q$, $q$i = 0
while i < 5:
    print(i)
    i += 1$q$,
 $q$Penghitung disiapkan dulu, lalu kondisi dicek. Jika True, isi perulangan dijalankan dan penghitung diubah, lalu kondisi dicek lagi.$q$),
-- ---------- Modul 3: Struktur Data ----------
('modul-3', 101, 'multiple', $q$Struktur data mana yang isinya BISA diubah (mutable)? (pilih semua yang benar)$q$, $q$$q$,
 $q$List, Dictionary, dan Set bisa diubah setelah dibuat. Tuple dan String immutable.$q$),
('modul-3', 102, 'multiple', $q$Ekspresi mana yang menghasilkan "mangga"? (pilih semua yang benar)$q$, $q$buah = ["apel", "jeruk", "mangga"]$q$,
 $q$Indeks dimulai dari 0, jadi "mangga" ada di indeks 2, sama dengan indeks -1 (terakhir) dan len(buah) - 1. buah[3] di luar jangkauan.$q$),
('modul-3', 103, 'order', $q$Susun kode berikut agar output-nya [3, 5, 8, 1].$q$, $q$$q$,
 $q$List diurutkan dulu menjadi [3, 5, 8], baru angka 1 ditambahkan di akhir. Kalau append dulu, hasil sort menjadi [1, 3, 5, 8].$q$),
('modul-3', 104, 'order', $q$Urutkan ekspresi berikut dari hasil TERKECIL ke TERBESAR.$q$, $q$$q$,
 $q${1, 1, 1} adalah set sehingga duplikat hilang (panjang 1). len() pada dictionary menghitung jumlah key (4).$q$),
-- ---------- Modul 4: Fungsi & Modul ----------
('modul-4', 101, 'multiple', $q$Pernyataan mana yang BENAR tentang return? (pilih semua yang benar)$q$, $q$$q$,
 $q$return langsung menghentikan fungsi, fungsi tanpa return mengembalikan None, dan return a, b mengembalikan tuple. return boleh muncul lebih dari sekali (mis. di if dan else).$q$),
('modul-4', 102, 'multiple', $q$Cara mana yang benar untuk memakai fungsi sqrt dari modul math? (pilih semua yang benar)$q$, $q$$q$,
 $q$Modul bisa di-import utuh (import math), di-import fungsinya saja (from math import sqrt), atau diberi alias (import math as m). Tanpa import, math tidak dikenal.$q$),
('modul-4', 103, 'order', $q$Susun kode berikut menjadi fungsi luas persegi panjang yang hasilnya dicetak.$q$, $q$$q$,
 $q$Definisi fungsi (def) ditulis dulu dengan isi yang menjorok, diakhiri return. Fungsi baru dipanggil setelah didefinisikan.$q$),
('modul-4', 104, 'order', $q$Urutkan yang terjadi saat print(kuadrat(3)) dijalankan.$q$, $q$def kuadrat(x):
    return x * x

print(kuadrat(3))$q$,
 $q$Fungsi di dalam print() dijalankan dulu: argumen masuk ke parameter, isi fungsi dihitung, nilai di-return, baru print menampilkannya.$q$),
-- ---------- Modul 5: OOP ----------
('modul-5', 101, 'multiple', $q$Pernyataan mana yang BENAR tentang class dan object? (pilih semua yang benar)$q$, $q$$q$,
 $q$Class adalah cetak biru dan bisa membuat banyak object. __init__ dipanggil otomatis saat object dibuat, dan self merujuk ke object itu sendiri.$q$),
('modul-5', 102, 'multiple', $q$Berdasarkan kode berikut, pernyataan mana yang BENAR? (pilih semua yang benar)$q$, $q$class Hewan:
    def __init__(self, nama):
        self.nama = nama
    def bersuara(self):
        return "..."

class Kucing(Hewan):
    def bersuara(self):
        return "Meong"$q$,
 $q$Kucing mewarisi __init__ dan attribute nama dari Hewan, lalu meng-override bersuara(). Object Hewan tetap memakai versi miliknya sendiri.$q$),
('modul-5', 103, 'order', $q$Susun kode berikut agar membuat class Mobil lalu mencetak mereknya.$q$, $q$$q$,
 $q$Class didefinisikan dulu (beserta __init__ yang mengisi self.merek), lalu object dibuat dan attribute-nya dicetak.$q$),
('modul-5', 104, 'order', $q$Urutkan yang terjadi saat k = Kucing("Tom") dijalankan.$q$, $q$class Kucing(Hewan):
    def __init__(self, nama):
        super().__init__(nama)
        self.suara = "Meong"$q$,
 $q$Object dibuat, __init__ milik Kucing dipanggil, super().__init__() menjalankan __init__ milik Hewan, lalu baris berikutnya dijalankan dan object disimpan ke k.$q$),
-- ---------- Modul 6: Proyek Akhir (Kalkulator) ----------
('modul-6', 101, 'multiple', $q$Kondisi mana yang perlu ditangani agar kalkulator tidak error atau berhenti tiba-tiba? (pilih semua yang benar)$q$, $q$$q$,
 $q$Pembagian dengan nol, input yang bukan angka, dan pilihan menu yang tidak ada bisa membuat program error atau salah. Angka negatif dan desimal tetap bisa dihitung.$q$),
('modul-6', 102, 'multiple', $q$Pemanggilan mana yang mengembalikan pesan error? (pilih semua yang benar)$q$, $q$def bagi(a, b):
    if b == 0:
        return "Error: pembagian dengan nol"
    return a / b$q$,
 $q$Yang dicek adalah pembagi b. 0.0 == 0 bernilai True, jadi bagi(5, 0.0) juga error. bagi(0, 10) aman karena yang nol pembilangnya.$q$),
('modul-6', 103, 'order', $q$Susun alur program kalkulator dari awal sampai akhir.$q$, $q$$q$,
 $q$Program menampilkan menu, menerima pilihan, meminta angka (dikonversi dengan float()), menghitung, lalu menampilkan hasil dan menawarkan hitung lagi.$q$),
('modul-6', 104, 'order', $q$Susun kode berikut agar program terus berjalan sampai pengguna mengetik q.$q$, $q$$q$,
 $q$while True mengulang terus. Input diambil di awal setiap putaran, dicek apakah "q" (break untuk keluar), baru pilihan lain diproses.$q$)
) AS v(slug, pos, kind, question, code_snippet, explanation)
JOIN stages s ON s.slug = v.slug
ON CONFLICT (stage_id, position) DO UPDATE SET
    kind = EXCLUDED.kind, question = EXCLUDED.question, code_snippet = EXCLUDED.code_snippet,
    explanation = EXCLUDED.explanation, points = EXCLUDED.points, is_active = EXCLUDED.is_active;

-- sort_order = urutan benar (soal order); is_correct = jawaban benar (soal multiple).
INSERT INTO quiz_options (question_id, label, content, is_correct, sort_order)
SELECT q.id, v.label, v.content, v.is_correct, v.sort_order
FROM (VALUES
-- Modul 1
('modul-1', 101, 'A', $q$nama_siswa$q$, true, NULL::int),
('modul-1', 101, 'B', $q$2nilai$q$, false, NULL),
('modul-1', 101, 'C', $q$_total$q$, true, NULL),
('modul-1', 101, 'D', $q$nilai-akhir$q$, false, NULL),
('modul-1', 101, 'E', $q$umurSiswa$q$, true, NULL),
('modul-1', 102, 'A', $q$"25"$q$, true, NULL),
('modul-1', 102, 'B', $q$25$q$, false, NULL),
('modul-1', 102, 'C', $q$'True'$q$, true, NULL),
('modul-1', 102, 'D', $q$3.14$q$, false, NULL),
('modul-1', 102, 'E', $q$input("Umur: ")$q$, true, NULL),
('modul-1', 103, 'A', $q$umur = input("Umur: ")$q$, false, 1),
('modul-1', 103, 'B', $q$umur = int(umur)$q$, false, 2),
('modul-1', 103, 'C', $q$umur_depan = umur + 1$q$, false, 3),
('modul-1', 103, 'D', $q$print(umur_depan)$q$, false, 4),
('modul-1', 104, 'A', $q$4 ** 2 menghasilkan 16$q$, false, 1),
('modul-1', 104, 'B', $q$3 * 16 menghasilkan 48$q$, false, 2),
('modul-1', 104, 'C', $q$2 + 48 menghasilkan 50$q$, false, 3),
('modul-1', 104, 'D', $q$print menampilkan 50$q$, false, 4),
-- Modul 2
('modul-2', 101, 'A', $q$0$q$, true, NULL),
('modul-2', 101, 'B', $q$"" (string kosong)$q$, true, NULL),
('modul-2', 101, 'C', $q$"0"$q$, false, NULL),
('modul-2', 101, 'D', $q$[] (list kosong)$q$, true, NULL),
('modul-2', 101, 'E', $q$-1$q$, false, NULL),
('modul-2', 102, 'A', $q$for i in range(1, 6): print(i)$q$, true, NULL),
('modul-2', 102, 'B', $q$for i in range(5): print(i)$q$, false, NULL),
('modul-2', 102, 'C', $q$for i in range(1, 5): print(i)$q$, false, NULL),
('modul-2', 102, 'D', $q$for i in [1, 2, 3, 4, 5]: print(i)$q$, true, NULL),
('modul-2', 103, 'A', $q$if nilai >= 75:$q$, false, 1),
('modul-2', 103, 'B', $q$    print("Lulus")$q$, false, 2),
('modul-2', 103, 'C', $q$elif nilai >= 60:$q$, false, 3),
('modul-2', 103, 'D', $q$    print("Remedial")$q$, false, 4),
('modul-2', 103, 'E', $q$else:$q$, false, 5),
('modul-2', 103, 'F', $q$    print("Gagal")$q$, false, 6),
('modul-2', 104, 'A', $q$Variabel penghitung disiapkan (i = 0)$q$, false, 1),
('modul-2', 104, 'B', $q$Kondisi i < 5 dicek$q$, false, 2),
('modul-2', 104, 'C', $q$Isi perulangan dijalankan (print(i))$q$, false, 3),
('modul-2', 104, 'D', $q$Penghitung diubah (i += 1), lalu kembali mengecek kondisi$q$, false, 4),
-- Modul 3
('modul-3', 101, 'A', $q$List$q$, true, NULL),
('modul-3', 101, 'B', $q$Tuple$q$, false, NULL),
('modul-3', 101, 'C', $q$Dictionary$q$, true, NULL),
('modul-3', 101, 'D', $q$Set$q$, true, NULL),
('modul-3', 101, 'E', $q$String$q$, false, NULL),
('modul-3', 102, 'A', $q$buah[2]$q$, true, NULL),
('modul-3', 102, 'B', $q$buah[-1]$q$, true, NULL),
('modul-3', 102, 'C', $q$buah[3]$q$, false, NULL),
('modul-3', 102, 'D', $q$buah[len(buah) - 1]$q$, true, NULL),
('modul-3', 102, 'E', $q$buah[-3]$q$, false, NULL),
('modul-3', 103, 'A', $q$data = [5, 3, 8]$q$, false, 1),
('modul-3', 103, 'B', $q$data.sort()$q$, false, 2),
('modul-3', 103, 'C', $q$data.append(1)$q$, false, 3),
('modul-3', 103, 'D', $q$print(data)$q$, false, 4),
('modul-3', 104, 'A', $q$len({1, 1, 1})$q$, false, 1),
('modul-3', 104, 'B', $q$len([0, 0])$q$, false, 2),
('modul-3', 104, 'C', $q$len((1, 2, 3))$q$, false, 3),
('modul-3', 104, 'D', $q$len({"a": 1, "b": 2, "c": 3, "d": 4})$q$, false, 4),
-- Modul 4
('modul-4', 101, 'A', $q$return langsung menghentikan fungsi saat itu juga$q$, true, NULL),
('modul-4', 101, 'B', $q$Fungsi tanpa return mengembalikan None$q$, true, NULL),
('modul-4', 101, 'C', $q$return hanya boleh ditulis sekali dalam satu fungsi$q$, false, NULL),
('modul-4', 101, 'D', $q$return sama saja dengan print$q$, false, NULL),
('modul-4', 101, 'E', $q$return a, b mengembalikan dua nilai sekaligus dalam bentuk tuple$q$, true, NULL),
('modul-4', 102, 'A', $q$import math, lalu math.sqrt(16)$q$, true, NULL),
('modul-4', 102, 'B', $q$from math import sqrt, lalu sqrt(16)$q$, true, NULL),
('modul-4', 102, 'C', $q$import sqrt from math, lalu sqrt(16)$q$, false, NULL),
('modul-4', 102, 'D', $q$import math as m, lalu m.sqrt(16)$q$, true, NULL),
('modul-4', 102, 'E', $q$Langsung math.sqrt(16) tanpa import$q$, false, NULL),
('modul-4', 103, 'A', $q$def luas(p, l):$q$, false, 1),
('modul-4', 103, 'B', $q$    hasil = p * l$q$, false, 2),
('modul-4', 103, 'C', $q$    return hasil$q$, false, 3),
('modul-4', 103, 'D', $q$print(luas(4, 5))$q$, false, 4),
('modul-4', 104, 'A', $q$Argumen 3 dikirim ke parameter x$q$, false, 1),
('modul-4', 104, 'B', $q$Isi fungsi dijalankan: x * x = 9$q$, false, 2),
('modul-4', 104, 'C', $q$return mengembalikan 9 ke pemanggil$q$, false, 3),
('modul-4', 104, 'D', $q$print menampilkan 9 ke layar$q$, false, 4),
-- Modul 5
('modul-5', 101, 'A', $q$Class adalah cetak biru, object adalah wujud nyatanya$q$, true, NULL),
('modul-5', 101, 'B', $q$Satu class bisa dipakai untuk membuat banyak object$q$, true, NULL),
('modul-5', 101, 'C', $q$__init__ harus dipanggil manual setelah object dibuat$q$, false, NULL),
('modul-5', 101, 'D', $q$self merujuk ke object yang sedang dipakai$q$, true, NULL),
('modul-5', 101, 'E', $q$Method tidak boleh punya parameter selain self$q$, false, NULL),
('modul-5', 102, 'A', $q$Kucing mewarisi attribute nama dari Hewan$q$, true, NULL),
('modul-5', 102, 'B', $q$Kucing("Tom").bersuara() menghasilkan "Meong"$q$, true, NULL),
('modul-5', 102, 'C', $q$Hewan("Rex").bersuara() menghasilkan "Meong"$q$, false, NULL),
('modul-5', 102, 'D', $q$Kucing("Tom") error karena Kucing tidak punya __init__ sendiri$q$, false, NULL),
('modul-5', 102, 'E', $q$Kucing meng-override method bersuara$q$, true, NULL),
('modul-5', 103, 'A', $q$class Mobil:$q$, false, 1),
('modul-5', 103, 'B', $q$    def __init__(self, merek):$q$, false, 2),
('modul-5', 103, 'C', $q$        self.merek = merek$q$, false, 3),
('modul-5', 103, 'D', $q$m = Mobil("Toyota")$q$, false, 4),
('modul-5', 103, 'E', $q$print(m.merek)$q$, false, 5),
('modul-5', 104, 'A', $q$Object Kucing baru dibuat$q$, false, 1),
('modul-5', 104, 'B', $q$__init__ milik Kucing dipanggil dengan nama = "Tom"$q$, false, 2),
('modul-5', 104, 'C', $q$super().__init__(nama) menjalankan __init__ milik Hewan$q$, false, 3),
('modul-5', 104, 'D', $q$self.suara = "Meong" dijalankan, lalu object disimpan ke k$q$, false, 4),
-- Modul 6
('modul-6', 101, 'A', $q$Pembagi bernilai 0$q$, true, NULL),
('modul-6', 101, 'B', $q$Input angka berupa teks, misalnya "abc"$q$, true, NULL),
('modul-6', 101, 'C', $q$Pilihan menu yang tidak tersedia$q$, true, NULL),
('modul-6', 101, 'D', $q$Angka negatif pada penjumlahan$q$, false, NULL),
('modul-6', 101, 'E', $q$Hasil berupa bilangan desimal$q$, false, NULL),
('modul-6', 102, 'A', $q$bagi(10, 0)$q$, true, NULL),
('modul-6', 102, 'B', $q$bagi(0, 10)$q$, false, NULL),
('modul-6', 102, 'C', $q$bagi(5, 0.0)$q$, true, NULL),
('modul-6', 102, 'D', $q$bagi(0, 0)$q$, true, NULL),
('modul-6', 102, 'E', $q$bagi(10, 2)$q$, false, NULL),
('modul-6', 103, 'A', $q$Tampilkan menu operasi$q$, false, 1),
('modul-6', 103, 'B', $q$Minta pengguna memilih operasi$q$, false, 2),
('modul-6', 103, 'C', $q$Minta dua angka, lalu ubah dengan float()$q$, false, 3),
('modul-6', 103, 'D', $q$Hitung sesuai operasi yang dipilih$q$, false, 4),
('modul-6', 103, 'E', $q$Tampilkan hasil, lalu tanya apakah ingin menghitung lagi$q$, false, 5),
('modul-6', 104, 'A', $q$while True:$q$, false, 1),
('modul-6', 104, 'B', $q$    pilihan = input("Pilih (1-4, q untuk keluar): ")$q$, false, 2),
('modul-6', 104, 'C', $q$    if pilihan == "q":$q$, false, 3),
('modul-6', 104, 'D', $q$        break$q$, false, 4),
('modul-6', 104, 'E', $q$    print("Memproses pilihan", pilihan)$q$, false, 5)
) AS v(slug, pos, label, content, is_correct, sort_order)
JOIN stages s ON s.slug = v.slug
JOIN quiz_questions q ON q.stage_id = s.id AND q.position = v.pos
ON CONFLICT (question_id, label) DO UPDATE SET
    content = EXCLUDED.content, is_correct = EXCLUDED.is_correct, sort_order = EXCLUDED.sort_order;

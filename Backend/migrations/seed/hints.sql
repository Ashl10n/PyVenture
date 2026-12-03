-- Seed hint untuk 36 tantangan Modul 1-6 (2 hint bertahap per tantangan).
-- Hint 1 = arah konsep, hint 2 = lebih konkret (bukan jawaban penuh).
-- Membuka hint tidak mengurangi poin. Aman dijalankan ulang (menimpa isi hint).
-- Jalankan SETELAH learning1.sql s.d. learning6.sql.

INSERT INTO exercise_hints (exercise_id, position, content)
SELECT e.id, v.pos, v.content
FROM (VALUES
  -- Modul 1
  ('modul-1-tantangan-1', 1, $h$Teks di Python harus diapit tanda kutip, lalu dimasukkan ke dalam print().$h$),
  ('modul-1-tantangan-1', 2, $h$Bentuknya: print("....") dengan isi teks persis sama, termasuk koma dan tanda seru.$h$),
  ('modul-1-tantangan-2', 1, $h$Setiap print() otomatis pindah ke baris baru, jadi tiga baris = tiga print().$h$),
  ('modul-1-tantangan-2', 2, $h$Perhatikan huruf besar-kecil: "Baris pertama" berbeda dengan "baris pertama".$h$),
  ('modul-1-tantangan-3', 1, $h$Python bisa menghitung langsung di dalam print(), tanpa tanda kutip.$h$),
  ('modul-1-tantangan-3', 2, $h$print("2 + 3") mencetak teksnya, sedangkan print(2 + 3) mencetak hasilnya.$h$),
  ('modul-1-tantangan-4', 1, $h$print() bisa menerima beberapa argumen yang dipisah koma; Python menambahkan spasi di antaranya.$h$),
  ('modul-1-tantangan-4', 2, $h$Coba print("Nama:", "....") dengan dua teks sebagai dua argumen.$h$),
  ('modul-1-tantangan-5', 1, $h$"teks" + 5000 akan error karena tipe datanya berbeda. Pakai koma di print() saja.$h$),
  ('modul-1-tantangan-5', 2, $h$Buat dulu variabel barang dan harga, lalu print(barang, "harganya", harga).$h$),
  ('modul-1-tantangan-6', 1, $h$input() selalu menghasilkan teks (string). Untuk dihitung, ubah dulu dengan int(input()).$h$),
  ('modul-1-tantangan-6', 2, $h$Urutannya: baca nama, harga, jumlah; hitung total = harga * jumlah; lalu print("Total untuk", jumlah, nama, "adalah", total).$h$),

  -- Modul 2
  ('modul-2-tantangan-1', 1, $h$Operator % memberi sisa bagi. Angka genap kalau sisa bagi 2-nya 0.$h$),
  ('modul-2-tantangan-1', 2, $h$if angka % 2 == 0: return "genap", selain itu return "ganjil". Ingat: return, bukan print.$h$),
  ('modul-2-tantangan-2', 1, $h$Cek dari nilai tertinggi dulu: >= 90, lalu >= 80, lalu >= 70, sisanya Grade D.$h$),
  ('modul-2-tantangan-2', 2, $h$Pakai if / elif / elif / else supaya hanya satu cabang yang jalan.$h$),
  ('modul-2-tantangan-3', 1, $h$range(1, n + 1) menghasilkan 1 sampai n. Angka akhir range tidak ikut.$h$),
  ('modul-2-tantangan-3', 2, $h$Siapkan hasil = [], lalu di dalam for panggil hasil.append(i), dan return hasil setelah loop selesai.$h$),
  ('modul-2-tantangan-4', 1, $h$Dua syarat harus benar sekaligus, jadi gabungkan dengan and.$h$),
  ('modul-2-tantangan-4', 2, $h$if nilai >= 75 and kehadiran >= 80: ... Perhatikan tulisan "Tidak lulus" (l kecil).$h$),
  ('modul-2-tantangan-5', 1, $h$while terus berulang selama kondisinya True. Kondisinya: n > 0.$h$),
  ('modul-2-tantangan-5', 2, $h$Di dalam while: append(n), lalu n -= 1. Kalau lupa mengurangi n, loop tidak pernah berhenti.$h$),
  ('modul-2-tantangan-6', 1, $h$Nested loop: loop luar untuk baris (i), loop dalam untuk kolom (j), keduanya 1 sampai n.$h$),
  ('modul-2-tantangan-6', 2, $h$Buat baris = [] di awal tiap putaran luar, isi dengan i * j di loop dalam, lalu tabel.append(baris).$h$),

  -- Modul 3
  ('modul-3-tantangan-1', 1, $h$Indeks 0 adalah elemen pertama, indeks -1 adalah elemen terakhir.$h$),
  ('modul-3-tantangan-1', 2, $h$Return list baru berisi dua elemen: [isi[0], isi[-1]].$h$),
  ('modul-3-tantangan-2', 1, $h$Slicing list[a:b] mengambil indeks a sampai b-1.$h$),
  ('modul-3-tantangan-2', 2, $h$Indeks 1 sampai 4 berarti [1:5].$h$),
  ('modul-3-tantangan-3', 1, $h$Set tidak menyimpan elemen kembar. Mengubah list menjadi set otomatis membuang duplikat.$h$),
  ('modul-3-tantangan-3', 2, $h$Cukup satu baris: return set(angka).$h$),
  ('modul-3-tantangan-4', 1, $h$append(), sort(), dan remove() mengubah list langsung dan return None, jadi jangan ditulis angka = angka.sort().$h$),
  ('modul-3-tantangan-4', 2, $h$Panggil ketiganya berurutan pada list angka, lalu return angka di akhir.$h$),
  ('modul-3-tantangan-5', 1, $h$biodata["kota"] error jika key tidak ada, sedangkan biodata.get("kota") mengembalikan None.$h$),
  ('modul-3-tantangan-5', 2, $h$Return [biodata["nama"], biodata.get("kota")].$h$),
  ('modul-3-tantangan-6', 1, $h$Operator | untuk union (gabungan), & untuk intersection (irisan).$h$),
  ('modul-3-tantangan-6', 2, $h$Return list berisi dua set: [a | b, a & b].$h$),

  -- Modul 4
  ('modul-4-tantangan-1', 1, $h$Gabungkan teks dengan +: "Halo, " + nama + "!".$h$),
  ('modul-4-tantangan-1', 2, $h$Pakai return, bukan print, karena penilaian membaca nilai yang dikembalikan fungsi.$h$),
  ('modul-4-tantangan-2', 1, $h$return mengirim nilai keluar dari fungsi; print hanya menampilkan ke layar.$h$),
  ('modul-4-tantangan-2', 2, $h$Isi fungsinya cukup satu baris: return a + b.$h$),
  ('modul-4-tantangan-3', 1, $h$Fungsi tanpa return otomatis mengembalikan None. Itulah yang diperiksa penilai.$h$),
  ('modul-4-tantangan-3', 2, $h$print("Halo,", nama + "!") mencetak "Halo, Budi!". Jangan tambahkan return.$h$),
  ('modul-4-tantangan-4', 1, $h$Nilai default ditulis di parameter: def biodata(nama, umur, kota="Jakarta").$h$),
  ('modul-4-tantangan-4', 2, $h$umur bisa berupa angka, jadi ubah dengan str(umur) sebelum digabung dengan +.$h$),
  ('modul-4-tantangan-5', 1, $h$Variabel yang dibuat di dalam fungsi bersifat lokal dan tidak mengubah variabel global bernama sama.$h$),
  ('modul-4-tantangan-5', 2, $h$Tulis x = 10 di luar fungsi; di dalam coba() tulis x = 5 lalu return x. Jangan pakai kata kunci global.$h$),
  ('modul-4-tantangan-6', 1, $h$Tulis ketiga import di paling atas: import math, import random, from datetime import datetime.$h$),
  ('modul-4-tantangan-6', 2, $h$math.sqrt(angka), random.seed(42) lalu random.randint(bawah, atas), dan datetime.now().year.$h$),

  -- Modul 5
  ('modul-5-tantangan-1', 1, $h$__init__ dipanggil otomatis saat object dibuat. Parameter pertamanya selalu self.$h$),
  ('modul-5-tantangan-1', 2, $h$Di dalam __init__: self.judul = judul dan self.penulis = penulis.$h$),
  ('modul-5-tantangan-2', 1, $h$Buat class Mobil dulu, lalu fungsi buat_mobil di LUAR class (tanpa indentasi).$h$),
  ('modul-5-tantangan-2', 2, $h$Di buat_mobil: mobil = Mobil(merk, warna), lalu return [mobil.merk, mobil.warna].$h$),
  ('modul-5-tantangan-3', 1, $h$Method adalah fungsi di dalam class; parameter pertamanya self untuk mengakses attribute.$h$),
  ('modul-5-tantangan-3', 2, $h$f-string memudahkan: return f"Mobil {self.merk} berwarna {self.warna}".$h$),
  ('modul-5-tantangan-4', 1, $h$Child class ditulis class Kucing(Hewan): sehingga mewarisi semua method Hewan.$h$),
  ('modul-5-tantangan-4', 2, $h$Override = tulis ulang method bersuara() dengan nama sama di Kucing, return "Meong".$h$),
  ('modul-5-tantangan-5', 1, $h$Attribute dengan dua garis bawah (self.__saldo) bersifat private: diakses lewat method, bukan dari luar.$h$),
  ('modul-5-tantangan-5', 2, $h$Di simulasi: buat Rekening, simpan cek_saldo() sebelum setor, panggil setor(), lalu return [sebelum, cek_saldo()].$h$),
  ('modul-5-tantangan-6', 1, $h$super().__init__(nama, gaji) menjalankan __init__ milik Karyawan, jadi nama dan gaji tidak perlu disimpan ulang.$h$),
  ('modul-5-tantangan-6', 2, $h$Di Manajer, simpan self.tunjangan, lalu override info() dengan f"{self.nama} (Manajer): {self.gaji + self.tunjangan}".$h$),

  -- Modul 6
  ('modul-6-tantangan-1', 1, $h$Simpan baris menu dalam list, persis sama termasuk jumlah tanda = di baris pertama dan terakhir.$h$),
  ('modul-6-tantangan-1', 2, $h$Setelah list menu, append("Anda memilih menu: " + pilihan), lalu return list-nya.$h$),
  ('modul-6-tantangan-2', 1, $h$Parameter berupa string, jadi ubah dulu: a = float(angka1), b = float(angka2).$h$),
  ('modul-6-tantangan-2', 2, $h$Bandingkan pilihan dengan string: if pilihan == "1": ... elif pilihan == "2": ... else: ...$h$),
  ('modul-6-tantangan-3', 1, $h$Dua fungsi terpisah, masing-masing dengan def sendiri dan return sendiri.$h$),
  ('modul-6-tantangan-3', 2, $h$def tambah(a, b): return a + b, dan def kurang(a, b): return a - b.$h$),
  ('modul-6-tantangan-4', 1, $h$Pakai indeks i untuk mengambil data[i] satu per satu di dalam while True, dan jangan lupa i += 1.$h$),
  ('modul-6-tantangan-4', 2, $h$Urutan cek: "stop" -> append("Selesai") lalu break; bukan angka -> append pesan error lalu continue; selain itu append("Angka: " + str(float(teks))).$h$),
  ('modul-6-tantangan-5', 1, $h$Cek pembaginya dulu sebelum membagi, karena membagi dengan 0 membuat program error.$h$),
  ('modul-6-tantangan-5', 2, $h$if b == 0: return "Error: Pembagian dengan nol!", selain itu return a / b.$h$),
  ('modul-6-tantangan-6', 1, $h$Pecah jadi tiga bagian: __init__ (riwayat = []), hitung() dengan if/elif per operator, dan tampilkan_riwayat().$h$),
  ('modul-6-tantangan-6', 2, $h$Simpan ke riwayat hanya jika perhitungan berhasil: self.riwayat.append({"angka1": a, "operator": operator, "angka2": b, "hasil": hasil}).$h$),
  ('modul-6-tantangan-6', 3, $h$tampilkan_riwayat: jika riwayat kosong return ["Belum ada riwayat perhitungan."]; jika tidak, mulai dari judul lalu tambahkan f"{r['angka1']} {r['operator']} {r['angka2']} = {r['hasil']}" untuk tiap r.$h$)
) AS v(slug, pos, content)
JOIN exercises e ON e.slug = v.slug
ON CONFLICT (exercise_id, position) DO UPDATE SET content = EXCLUDED.content;

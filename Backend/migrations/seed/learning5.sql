
-- Seed Latihan Soal Modul 5 (mode fungsi: dinilai dari nilai return): 6 tantangan (3 Easy 10 poin, 2 Medium 30 poin, 1 Hard 50 poin)
-- Sumber: LATIHAN TEST CASE MODUL 5. Aman dijalankan ulang. Jalankan setelah stage5.sql.
-- difficulty: beginner = Easy, intermediate = Medium, advanced = Hard. xp = poin maksimal.
-- Butuh migrasi 012 (match_mode 'function'). input test = pemanggilan, expected = nilai return.


INSERT INTO exercises (slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
                       input_format, output_format, starter_code, solution_code,
                       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns,
                       stage_id, is_public, penalty_percent)
SELECT v.*, s.id, true, 30
FROM (VALUES
('modul-5-tantangan-1', $q$Ruang Cetakan (Class & Object)$q$, $q$Buat class Buku dengan __init__(self, judul, penulis) yang menyimpan judul dan penulis sebagai attribute self.judul dan self.penulis. Penilaian akan membuat object Buku dan membaca attribute-nya.$q$, $q$Setelah keluar dari Menara Fungsi & Modul, kamu tiba di Kastel OOP di PyVenture. Di ruang pertama, ada mesin cetakan ajaib. Penjaga ruang berkata, "Class adalah cetakan, object adalah barang jadi. Buatlah cetakan dan hasilkan barangnya!"$q$,
 'beginner', 1, 10, 5,
 $q$Buku(judul, penulis): judul dan penulis berupa string.$q$, $q$Object dengan attribute judul dan penulis.$q$,
 $q$class Buku:
    def __init__(self, judul, penulis):
        # Tulis kode kamu di sini
        pass
$q$, $q$class Buku:
    def __init__(self, judul, penulis):
        self.judul = judul
        self.penulis = penulis
$q$,
 $q$Tepat! Cetakan bekerja! Setiap object punya attribute sendiri. buku1.judul mengambil judul milik buku1, buku2.penulis mengambil penulis milik buku2.$q$, $q$Simpan parameter ke attribute dengan self.judul = judul dan self.penulis = penulis.$q$,
 ARRAY[$q$class $q$, $q$__init__$q$, $q$self.$q$]::text[], '{}'::text[]),
('modul-5-tantangan-2', $q$Aula Init (init & Attribute dengan Input)$q$, $q$Buat class Mobil dengan __init__(self, merk, warna) yang menyimpan merk dan warna sebagai attribute self.merk dan self.warna. Lalu buat fungsi buat_mobil(merk, warna) yang membuat object Mobil dan me-return list [mobil.merk, mobil.warna].$q$, $q$Kamu memasuki Aula Init di PyVenture. Di sini, setiap object baru harus diisi datanya lewat __init__. Penjaga aula berkata, "Isi data object dengan benar, atau object itu akan kosong!"$q$,
 'beginner', 2, 10, 5,
 $q$buat_mobil(merk, warna): merk dan warna berupa string.$q$, $q$Return list [merk, warna] yang dibaca dari object Mobil.$q$,
 $q$class Mobil:
    def __init__(self, merk, warna):
        pass


def buat_mobil(merk, warna):
    pass
$q$, $q$class Mobil:
    def __init__(self, merk, warna):
        self.merk = merk
        self.warna = warna


def buat_mobil(merk, warna):
    mobil1 = Mobil(merk, warna)
    return [mobil1.merk, mobil1.warna]
$q$,
 $q$Tepat! Aula Init terbuka! __init__ otomatis dipanggil saat Mobil(merk, warna) dibuat, mengisi attribute self.merk dan self.warna.$q$, $q$Buat object dengan Mobil(merk, warna), lalu ambil attribute-nya lewat mobil1.merk dan mobil1.warna.$q$,
 ARRAY[$q$__init__$q$, $q$self.merk$q$, $q$self.warna$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-5-tantangan-3', $q$Ruang Method (Method di dalam Class)$q$, $q$Buat class Mobil dengan __init__(self, merk, warna) dan method info() yang me-return string "Mobil <merk> berwarna <warna>".$q$, $q$Kamu memasuki Ruang Method di PyVenture. Di sini, setiap object punya perilaku (method) yang bisa dipanggil. Penjaga ruang berkata, "Method adalah fungsi milik object. Panggil lewat object-nya!"$q$,
 'beginner', 3, 10, 5,
 $q$Mobil(merk, warna): merk dan warna berupa string.$q$, $q$info() me-return "Mobil <merk> berwarna <warna>".$q$,
 $q$class Mobil:
    def __init__(self, merk, warna):
        pass

    def info(self):
        pass
$q$, $q$class Mobil:
    def __init__(self, merk, warna):
        self.merk = merk
        self.warna = warna

    def info(self):
        return f"Mobil {self.merk} berwarna {self.warna}"
$q$,
 $q$Tepat! Ruang Method terbuka! Method info() mengakses attribute lewat self.merk dan self.warna, lalu mengembalikan string yang diformat.$q$, $q$Method info() menerima self dan me-return string, misalnya dengan f-string.$q$,
 ARRAY[$q$def info(self$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-5-tantangan-4', $q$Lorong Warisan (Inheritance & Override)$q$, $q$Buat parent class Hewan dengan method bersuara() yang me-return "Suara hewan". Buat child class Kucing(Hewan) yang meng-override bersuara() menjadi "Meong".$q$, $q$Kamu memasuki Lorong Warisan di PyVenture. Di sini, child class mewarisi sifat parent, tapi bisa meng-override method. Penjaga lorong berkata, "Buat child class yang mewarisi parent, lalu override method-nya!"$q$,
 'intermediate', 4, 30, 15,
 $q$Hewan() dan Kucing() tanpa parameter.$q$, $q$Hewan().bersuara() → "Suara hewan", Kucing().bersuara() → "Meong".$q$,
 $q$class Hewan:
    def bersuara(self):
        pass


class Kucing(Hewan):
    pass
$q$, $q$class Hewan:
    def bersuara(self):
        return "Suara hewan"


class Kucing(Hewan):
    def bersuara(self):
        return "Meong"
$q$,
 $q$Tepat! Lorong Warisan terlewati! Kucing mewarisi Hewan, tapi meng-override bersuara() sehingga outputnya "Meong", bukan "Suara hewan".$q$, $q$Kucing mewarisi Hewan (class Kucing(Hewan)) lalu mendefinisikan ulang method bersuara().$q$,
 ARRAY[$q$class Kucing(Hewan)$q$, $q$def bersuara$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-5-tantangan-5', $q$Ruang Rahasia (Enkapsulasi / Private Attribute)$q$, $q$Buat class Rekening dengan __init__(self, saldo) yang menyimpan saldo di attribute private self.__saldo. Buat method cek_saldo() yang me-return __saldo, dan setor(jumlah) yang menambah __saldo hanya jika jumlah > 0.
Lalu buat fungsi simulasi(saldo_awal, jumlah_setor) yang membuat Rekening, lalu me-return list [saldo sebelum setor, saldo sesudah setor].$q$, $q$Kamu memasuki Ruang Rahasia di PyVenture. Di sini, data rahasia disembunyikan dengan awalan __ (private). Penjaga ruang berkata, "Data private tidak bisa diakses langsung dari luar, gunakan method getter!"$q$,
 'intermediate', 5, 30, 15,
 $q$simulasi(saldo_awal, jumlah_setor): bilangan bulat.$q$, $q$Return list [saldo sebelum, saldo sesudah].$q$,
 $q$class Rekening:
    def __init__(self, saldo):
        pass

    def cek_saldo(self):
        pass

    def setor(self, jumlah):
        pass


def simulasi(saldo_awal, jumlah_setor):
    pass
$q$, $q$class Rekening:
    def __init__(self, saldo):
        self.__saldo = saldo

    def cek_saldo(self):
        return self.__saldo

    def setor(self, jumlah):
        if jumlah > 0:
            self.__saldo += jumlah


def simulasi(saldo_awal, jumlah_setor):
    r = Rekening(saldo_awal)
    sebelum = r.cek_saldo()
    r.setor(jumlah_setor)
    return [sebelum, r.cek_saldo()]
$q$,
 $q$Tepat! Ruang Rahasia terbuka! __saldo tidak bisa diakses langsung dari luar (r.__saldo akan error), tapi bisa lewat method cek_saldo(). setor() menambah saldo hanya jika jumlah > 0.$q$, $q$Attribute private ditulis dengan dua garis bawah (self.__saldo). Setor hanya jika jumlah > 0.$q$,
 ARRAY[$q$__saldo$q$, $q$def cek_saldo$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-5-tantangan-6', $q$Puncak Kastel (Inheritance + super() + Override)$q$, $q$Buat parent class Karyawan dengan __init__(self, nama, gaji) dan method info() yang me-return "<nama>: <gaji>". Buat child class Manajer(Karyawan) dengan __init__(self, nama, gaji, tunjangan) yang memanggil super().__init__(nama, gaji) lalu menyimpan tunjangan. Override info() di Manajer agar me-return "<nama> (Manajer): <gaji + tunjangan>".$q$, $q$Inilah tantangan terakhir di Kastel OOP! Kamu tiba di Puncak Kastel. Di sini, kamu harus menggabungkan tiga konsep lanjutan: inheritance (child mewarisi parent), super() (memanggil method parent dari child), dan override (child mendefinisikan ulang method parent).$q$,
 'advanced', 6, 50, 45,
 $q$Karyawan(nama, gaji) dan Manajer(nama, gaji, tunjangan): gaji dan tunjangan bilangan bulat.$q$, $q$info() me-return string sesuai class-nya.$q$,
 $q$class Karyawan:
    def __init__(self, nama, gaji):
        pass

    def info(self):
        pass


class Manajer(Karyawan):
    def __init__(self, nama, gaji, tunjangan):
        pass

    def info(self):
        pass
$q$, $q$class Karyawan:
    def __init__(self, nama, gaji):
        self.nama = nama
        self.gaji = gaji

    def info(self):
        return f"{self.nama}: {self.gaji}"


class Manajer(Karyawan):
    def __init__(self, nama, gaji, tunjangan):
        super().__init__(nama, gaji)
        self.tunjangan = tunjangan

    def info(self):
        return f"{self.nama} (Manajer): {self.gaji + self.tunjangan}"
$q$,
 $q$Tepat! Puncak Kastel terbuka! super().__init__(nama, gaji) menginisialisasi attribute parent, lalu child menambah tunjangan. Override info() membuat output berbeda dari parent. Selamat, kamu resmi menjadi OOP Sorcerer! 🎉$q$, $q$Di Manajer.__init__, panggil super().__init__(nama, gaji) agar nama dan gaji tersimpan, lalu simpan tunjangan.$q$,
 ARRAY[$q$super().__init__$q$, $q$class Manajer(Karyawan)$q$, $q$def info$q$, $q$return$q$]::text[], '{}'::text[])
) AS v(slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
       input_format, output_format, starter_code, solution_code,
       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns)
CROSS JOIN stages s
WHERE s.slug = 'modul-5'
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
WHERE exercise_id IN (SELECT id FROM exercises WHERE slug LIKE 'modul-5-tantangan-%');

INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, v.mode
FROM (VALUES
('modul-5-tantangan-1', 1, $q$Buku("Python Dasar", "Budi").judul$q$, $q$'Python Dasar'$q$, false, $q$judul buku1.$q$, 'function'),
('modul-5-tantangan-1', 2, $q$Buku("Struktur Data", "Ani").penulis$q$, $q$'Ani'$q$, false, $q$penulis buku2.$q$, 'function'),
('modul-5-tantangan-1', 3, $q$[Buku("Algoritma", "Citra").judul, Buku("Algoritma", "Citra").penulis]$q$, $q$['Algoritma', 'Citra']$q$, true, $q$Judul dan penulis lain.$q$, 'function'),
('modul-5-tantangan-1', 4, $q$Buku("", "Anonim").penulis$q$, $q$'Anonim'$q$, true, $q$Judul kosong.$q$, 'function'),
('modul-5-tantangan-2', 1, $q$buat_mobil("Toyota", "Merah")$q$, $q$['Toyota', 'Merah']$q$, false, $q$Toyota merah.$q$, 'function'),
('modul-5-tantangan-2', 2, $q$buat_mobil("Honda", "Biru")$q$, $q$['Honda', 'Biru']$q$, false, $q$Honda biru.$q$, 'function'),
('modul-5-tantangan-2', 3, $q$buat_mobil("Suzuki", "Hitam")$q$, $q$['Suzuki', 'Hitam']$q$, true, $q$Suzuki hitam.$q$, 'function'),
('modul-5-tantangan-2', 4, $q$Mobil("Daihatsu", "Putih").warna$q$, $q$'Putih'$q$, true, $q$Attribute langsung dari class Mobil.$q$, 'function'),
('modul-5-tantangan-3', 1, $q$Mobil("Toyota", "Merah").info()$q$, $q$'Mobil Toyota berwarna Merah'$q$, false, $q$Contoh dari soal.$q$, 'function'),
('modul-5-tantangan-3', 2, $q$Mobil("Honda", "Biru").info()$q$, $q$'Mobil Honda berwarna Biru'$q$, false, $q$Mobil lain.$q$, 'function'),
('modul-5-tantangan-3', 3, $q$Mobil("Wuling", "Hijau Muda").info()$q$, $q$'Mobil Wuling berwarna Hijau Muda'$q$, true, $q$Warna dengan spasi.$q$, 'function'),
('modul-5-tantangan-3', 4, $q$[Mobil("A", "B").info(), Mobil("C", "D").info()]$q$, $q$['Mobil A berwarna B', 'Mobil C berwarna D']$q$, true, $q$Dua object berbeda.$q$, 'function'),
('modul-5-tantangan-4', 1, $q$Kucing().bersuara()$q$, $q$'Meong'$q$, false, $q$Kucing meng-override → Meong.$q$, 'function'),
('modul-5-tantangan-4', 2, $q$Hewan().bersuara()$q$, $q$'Suara hewan'$q$, false, $q$Parent tetap → Suara hewan.$q$, 'function'),
('modul-5-tantangan-4', 3, $q$isinstance(Kucing(), Hewan)$q$, $q$True$q$, true, $q$Kucing adalah turunan Hewan.$q$, 'function'),
('modul-5-tantangan-4', 4, $q$[Hewan().bersuara(), Kucing().bersuara()]$q$, $q$['Suara hewan', 'Meong']$q$, true, $q$Keduanya sekaligus.$q$, 'function'),
('modul-5-tantangan-5', 1, $q$simulasi(100000, 50000)$q$, $q$[100000, 150000]$q$, false, $q$Setor 50000.$q$, 'function'),
('modul-5-tantangan-5', 2, $q$simulasi(200000, 30000)$q$, $q$[200000, 230000]$q$, false, $q$Setor 30000.$q$, 'function'),
('modul-5-tantangan-5', 3, $q$simulasi(50000, 0)$q$, $q$[50000, 50000]$q$, true, $q$Setor 0 tidak menambah saldo.$q$, 'function'),
('modul-5-tantangan-5', 4, $q$simulasi(1000, -500)$q$, $q$[1000, 1000]$q$, true, $q$Setor negatif ditolak.$q$, 'function'),
('modul-5-tantangan-5', 5, $q$hasattr(Rekening(5), "saldo")$q$, $q$False$q$, true, $q$Saldo harus private (__saldo), bukan attribute biasa.$q$, 'function'),
('modul-5-tantangan-6', 1, $q$Manajer("Budi", 5000, 2000).info()$q$, $q$'Budi (Manajer): 7000'$q$, false, $q$Gaji + tunjangan.$q$, 'function'),
('modul-5-tantangan-6', 2, $q$Karyawan("Ani", 6000).info()$q$, $q$'Ani: 6000'$q$, false, $q$Karyawan biasa.$q$, 'function'),
('modul-5-tantangan-6', 3, $q$Manajer("Citra", 8000, 0).info()$q$, $q$'Citra (Manajer): 8000'$q$, true, $q$Tunjangan 0.$q$, 'function'),
('modul-5-tantangan-6', 4, $q$isinstance(Manajer("Dodi", 1, 1), Karyawan)$q$, $q$True$q$, true, $q$Manajer turunan Karyawan.$q$, 'function'),
('modul-5-tantangan-6', 5, $q$[Manajer("Eka", 7000, 1500).nama, Manajer("Eka", 7000, 1500).gaji]$q$, $q$['Eka', 7000]$q$, true, $q$nama & gaji disimpan lewat super().__init__.$q$, 'function')
) AS v(slug, pos, input, expected, hidden, descr, mode)
JOIN exercises e ON e.slug = v.slug;

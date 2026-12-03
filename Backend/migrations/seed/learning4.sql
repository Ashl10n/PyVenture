
-- Seed Latihan Soal Modul 4 (mode fungsi: dinilai dari nilai return): 6 tantangan (3 Easy 10 poin, 2 Medium 30 poin, 1 Hard 50 poin)
-- Sumber: LATIHAN TEST CASE MODUL 4. Aman dijalankan ulang. Jalankan setelah stage4.sql.
-- difficulty: beginner = Easy, intermediate = Medium, advanced = Hard. xp = poin maksimal.
-- Butuh migrasi 012 (match_mode 'function'). input test = pemanggilan, expected = nilai return.


INSERT INTO exercises (slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
                       input_format, output_format, starter_code, solution_code,
                       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns,
                       stage_id, is_public, penalty_percent)
SELECT v.*, s.id, true, 30
FROM (VALUES
('modul-4-tantangan-1', $q$Gerbang Sapaan (Fungsi Sederhana)$q$, $q$Penjaga Gerbang Sapaan berkata, "Untuk membuka gerbang ini, buatlah fungsi sapa(nama) yang me-return kalimat sapaan Halo, <nama>!"$q$, $q$Setelah keluar dari Kuil Struktur Data, kamu tiba di Gerbang Sapaan di PyVenture. Penjaga gerbang hanya mau membuka pintu jika kamu bisa menyapa dengan benar. Kamu harus membuat fungsi yang bisa dipanggil berulang kali, itulah kekuatan def.$q$,
 'beginner', 1, 10, 5,
 $q$Parameter nama: string.$q$, $q$Return string "Halo, <nama>!".$q$,
 $q$def sapa(nama):
    # Tulis kode kamu di sini
    pass
$q$, $q$def sapa(nama):
    return "Halo, " + nama + "!"
$q$,
 $q$Tepat! Gerbang Sapaan terbuka! Fungsi sapa menerima parameter nama dari input(), lalu mencetak sapaan.$q$, $q$Gabungkan "Halo, ", nama, dan "!" lalu return hasilnya. Perhatikan spasi setelah koma.$q$,
 ARRAY[$q$def $q$, $q$return$q$]::text[], '{}'::text[]),
('modul-4-tantangan-2', $q$Menara Penjumlahan (Return)$q$, $q$Penjaga menara menunjuk ke dua batu ajaib. "Buatlah fungsi tambah(a, b) yang mengembalikan (return) hasil a + b, bukan mencetaknya."$q$, $q$Kamu memasuki Menara Penjumlahan di PyVenture. Di sini, setiap batu harus dijumlahkan untuk membuka pintu berikutnya. Penjaga menara berkata, "Gunakan return agar hasilnya bisa dipakai lagi!" Kamu harus membedakan print() dan return.$q$,
 'beginner', 2, 10, 5,
 $q$Parameter a: bilangan bulat.
Parameter b: bilangan bulat.$q$, $q$Return a + b.$q$,
 $q$def tambah(a, b):
    # Tulis kode kamu di sini
    pass
$q$, $q$def tambah(a, b):
    return a + b
$q$,
 $q$Tepat! Menara Penjumlahan terbuka! return a + b mengembalikan nilai yang bisa disimpan ke variabel hasil, lalu dicetak.$q$, $q$Gunakan return a + b, bukan print().$q$,
 ARRAY[$q$def $q$, $q$return$q$]::text[], '{}'::text[]),
('modul-4-tantangan-3', $q$Ruang Hampa (Fungsi Tanpa Return)$q$, $q$Penjaga Ruang Hampa berkata, "Buatlah fungsi sapa_hampa(nama) yang HANYA mencetak Halo, <nama>! dengan print() tanpa return." Fungsi tanpa return otomatis mengembalikan None. Penilaian memanggil fungsimu dan memastikan hasilnya None.$q$, $q$Kamu memasuki Ruang Hampa di PyVenture. Di sini, segala sesuatu yang tidak dikembalikan akan menjadi None. Penjaga ruang berkata, "Fungsi tanpa return akan mengembalikan None, buktikan pemahamanmu!"$q$,
 'beginner', 3, 10, 5,
 $q$Parameter nama: string.$q$, $q$Fungsi mencetak Halo, <nama>! dan hasil pemanggilannya None.$q$,
 $q$def sapa_hampa(nama):
    # Tulis kode kamu di sini
    pass
$q$, $q$def sapa_hampa(nama):
    print("Halo,", nama + "!")
$q$,
 $q$Tepat! Ruang Hampa terlewati! Fungsi tanpa return mengembalikan None secara otomatis, sehingga x bernilai None.$q$, $q$Fungsi ini tidak boleh memakai return. Cukup print() di dalamnya; hasil pemanggilannya otomatis None.$q$,
 ARRAY[$q$def $q$, $q$print($q$]::text[], ARRAY[$q$return$q$]::text[]),
('modul-4-tantangan-4', $q$Aula Parameter Default$q$, $q$Penjaga aula menyodorkan formulir biodata. "Jika kota tidak diisi, default-nya Jakarta." Buatlah fungsi biodata(nama, umur, kota="Jakarta") yang me-return kalimat <nama> berumur <umur> tahun dari <kota>. Fungsi akan dipanggil dengan argumen biasa maupun keyword argument (mis. biodata(umur=25, nama="Andi")).$q$, $q$Kamu memasuki Aula Parameter Default di PyVenture. Di sini, setiap pintu punya nama default, tapi kamu bisa menggantinya jika mau. Penjaga aula berkata, "Gunakan parameter default dan keyword argument untuk membuka pintu!"$q$,
 'intermediate', 4, 30, 15,
 $q$Parameter nama: string.
Parameter umur: bilangan bulat.
Parameter kota: string (opsional, default "Jakarta").$q$, $q$Return string "<nama> berumur <umur> tahun dari <kota>".$q$,
 $q$def biodata(nama, umur, kota="Jakarta"):
    # Tulis kode kamu di sini
    pass
$q$, $q$def biodata(nama, umur, kota="Jakarta"):
    return nama + " berumur " + str(umur) + " tahun dari " + kota
$q$,
 $q$Tepat! Aula Parameter Default terbuka! Jika kota kosong (string "" dianggap False), fungsi dipanggil tanpa argumen kota sehingga default "Jakarta" dipakai. Keyword argument (nama=nama, umur=umur) membuat pemanggilan lebih jelas.$q$, $q$Beri parameter kota nilai default "Jakarta". umur berupa angka: ubah ke str() saat digabung dengan teks.$q$,
 ARRAY[$q$Jakarta$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-4-tantangan-5', $q$Menara Scope (Variabel Lokal vs Global)$q$, $q$Penjaga menara berkata, "Di dunia luar, ada variabel global x = 10. Buatlah fungsi coba() yang membuat variabel LOKAL x = 5 di dalamnya dan me-return nilai x lokal itu." Setelah coba() dipanggil, x global harus tetap 10 (jangan pakai global).$q$, $q$Kamu memasuki Menara Scope di PyVenture. Di sini ada dua dunia: dunia luar (global) dan dunia dalam fungsi (lokal). Penjaga menara berkata, "Variabel lokal hanya berlaku di dalam fungsi; variabel global tetap utuh di luar!"$q$,
 'intermediate', 5, 30, 15,
 $q$(Tidak ada parameter.) Di luar fungsi harus ada x = 10.$q$, $q$coba() me-return 5; x global tetap 10.$q$,
 $q$x = 10

def coba():
    # Tulis kode kamu di sini
    pass
$q$, $q$x = 10

def coba():
    x = 5
    return x
$q$,
 $q$Tepat! Variabel lokal x = 5 hanya berlaku di dalam fungsi; variabel global x = 10 tetap utuh di luar fungsi.$q$, $q$Variabel x di dalam fungsi adalah variabel lokal, tidak mengubah x global. Jangan gunakan kata kunci global.$q$,
 ARRAY[$q$def coba$q$, $q$x = 5$q$, $q$return$q$]::text[], ARRAY[$q$global$q$]::text[]),
('modul-4-tantangan-6', $q$Gerbang Modul Bawaan (math, random, datetime)$q$, $q$Gunakan tiga cara import: import math, import random, dan from datetime import datetime.
1. Buat fungsi akar(angka) yang me-return akar kuadrat angka dengan math.sqrt.
2. Buat fungsi acak(bawah, atas) yang memanggil random.seed(42) lalu me-return random.randint(bawah, atas), supaya hasilnya konsisten.
3. Buat fungsi tahun_ini() yang me-return tahun sekarang dengan datetime.now().year.$q$, $q$Inilah tantangan terakhir di PyVenture Fungsi & Modul! Kamu tiba di Gerbang Modul Bawaan. Di sini ada tiga pilar ajaib: Pilar Matematika (math), Pilar Keacakan (random), dan Pilar Waktu (datetime). Untuk membuka gerbang, gunakan ketiganya dengan tiga cara import yang berbeda.$q$,
 'advanced', 6, 50, 45,
 $q$akar(angka): angka ≥ 0.
acak(bawah, atas): batas bawah ≤ batas atas.
tahun_ini(): tanpa parameter.$q$, $q$akar → float, acak → bilangan bulat (seed 42), tahun_ini → tahun berjalan.$q$,
 $q$import math
import random
from datetime import datetime


def akar(angka):
    pass


def acak(bawah, atas):
    pass


def tahun_ini():
    pass
$q$, $q$import math
import random
from datetime import datetime


def akar(angka):
    return math.sqrt(angka)


def acak(bawah, atas):
    random.seed(42)
    return random.randint(bawah, atas)


def tahun_ini():
    return datetime.now().year
$q$,
 $q$Tepat! Gerbang Modul Bawaan terbuka! Kamu berhasil menggunakan tiga modul bawaan dengan tiga cara import berbeda. seed(42) membuat hasil acak konsisten. Selamat, kamu resmi menjadi Function Wizard! 🎉$q$, $q$Panggil random.seed(42) di dalam acak() tepat sebelum randint() agar hasilnya selalu sama.$q$,
 ARRAY[$q$import math$q$, $q$import random$q$, $q$from datetime import datetime$q$, $q$random.seed(42)$q$, $q$return$q$]::text[], '{}'::text[])
) AS v(slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
       input_format, output_format, starter_code, solution_code,
       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns)
CROSS JOIN stages s
WHERE s.slug = 'modul-4'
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
WHERE exercise_id IN (SELECT id FROM exercises WHERE slug LIKE 'modul-4-tantangan-%');

INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, v.mode
FROM (VALUES
('modul-4-tantangan-1', 1, $q$sapa("Budi")$q$, $q$'Halo, Budi!'$q$, false, $q$Halo, Budi!$q$, 'function'),
('modul-4-tantangan-1', 2, $q$sapa("Andi")$q$, $q$'Halo, Andi!'$q$, false, $q$Halo, Andi!$q$, 'function'),
('modul-4-tantangan-1', 3, $q$sapa("Citra")$q$, $q$'Halo, Citra!'$q$, true, $q$Nama lain.$q$, 'function'),
('modul-4-tantangan-1', 4, $q$sapa("Siti Nurhaliza")$q$, $q$'Halo, Siti Nurhaliza!'$q$, true, $q$Nama dengan spasi.$q$, 'function'),
('modul-4-tantangan-1', 5, $q$sapa("")$q$, $q$'Halo, !'$q$, true, $q$Nama kosong.$q$, 'function'),
('modul-4-tantangan-2', 1, $q$tambah(3, 5)$q$, $q$8$q$, false, $q$3 + 5 = 8.$q$, 'function'),
('modul-4-tantangan-2', 2, $q$tambah(10, 20)$q$, $q$30$q$, false, $q$10 + 20 = 30.$q$, 'function'),
('modul-4-tantangan-2', 3, $q$tambah(-4, 4)$q$, $q$0$q$, true, $q$Hasil nol.$q$, 'function'),
('modul-4-tantangan-2', 4, $q$tambah(0, 0)$q$, $q$0$q$, true, $q$Nol.$q$, 'function'),
('modul-4-tantangan-2', 5, $q$tambah(123, 877)$q$, $q$1000$q$, true, $q$Angka besar.$q$, 'function'),
('modul-4-tantangan-3', 1, $q$sapa_hampa("Budi")$q$, $q$None$q$, false, $q$Hasil pemanggilan = None.$q$, 'function'),
('modul-4-tantangan-3', 2, $q$sapa_hampa("Ani")$q$, $q$None$q$, true, $q$Hasil pemanggilan = None.$q$, 'function'),
('modul-4-tantangan-3', 3, $q$[sapa_hampa("A"), sapa_hampa("B")]$q$, $q$[None, None]$q$, true, $q$Dua kali dipanggil, keduanya None.$q$, 'function'),
('modul-4-tantangan-4', 1, $q$biodata("Budi", 20, "Bandung")$q$, $q$'Budi berumur 20 tahun dari Bandung'$q$, false, $q$Kota diisi.$q$, 'function'),
('modul-4-tantangan-4', 2, $q$biodata(nama="Andi", umur=25)$q$, $q$'Andi berumur 25 tahun dari Jakarta'$q$, false, $q$Kota kosong → pakai default Jakarta.$q$, 'function'),
('modul-4-tantangan-4', 3, $q$biodata("Citra", 19, kota="Surabaya")$q$, $q$'Citra berumur 19 tahun dari Surabaya'$q$, true, $q$Kota sebagai keyword argument.$q$, 'function'),
('modul-4-tantangan-4', 4, $q$biodata(umur=30, nama="Eka")$q$, $q$'Eka berumur 30 tahun dari Jakarta'$q$, true, $q$Urutan keyword argument dibalik.$q$, 'function'),
('modul-4-tantangan-4', 5, $q$biodata("Fajar", 0)$q$, $q$'Fajar berumur 0 tahun dari Jakarta'$q$, true, $q$Default kota, umur 0.$q$, 'function'),
('modul-4-tantangan-5', 1, $q$[coba(), x]$q$, $q$[5, 10]$q$, false, $q$coba() → 5, x global tetap 10.$q$, 'function'),
('modul-4-tantangan-5', 2, $q$x$q$, $q$10$q$, true, $q$x global = 10.$q$, 'function'),
('modul-4-tantangan-5', 3, $q$[coba(), coba(), x]$q$, $q$[5, 5, 10]$q$, true, $q$Dipanggil berkali-kali, x global tetap 10.$q$, 'function'),
('modul-4-tantangan-6', 1, $q$[akar(16), acak(1, 100)]$q$, $q$[4, 82]$q$, false, $q$akar(16) = 4.0, acak(1, 100) dengan seed 42 = 82.$q$, 'function'),
('modul-4-tantangan-6', 2, $q$[akar(25), acak(1, 10)]$q$, $q$[5, 2]$q$, false, $q$akar(25) = 5.0, acak(1, 10) dengan seed 42 = 2.$q$, 'function'),
('modul-4-tantangan-6', 3, $q$[akar(9), acak(50, 60)]$q$, $q$[3, 60]$q$, true, $q$akar(9) = 3.0, acak(50, 60) = 60.$q$, 'function'),
('modul-4-tantangan-6', 4, $q$akar(2)$q$, $q$1.414214$q$, true, $q$Akar bukan bilangan bulat.$q$, 'function'),
('modul-4-tantangan-6', 5, $q$tahun_ini() == __import__("datetime").datetime.now().year$q$, $q$True$q$, true, $q$Tahun berjalan.$q$, 'function')
) AS v(slug, pos, input, expected, hidden, descr, mode)
JOIN exercises e ON e.slug = v.slug;

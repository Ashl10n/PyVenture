
-- Seed Latihan Soal Modul 6 (mode fungsi: dinilai dari nilai return): 6 tantangan (3 Easy 10 poin, 2 Medium 30 poin, 1 Hard 50 poin)
-- Sumber: LATIHAN TEST CASE MODUL 6. Aman dijalankan ulang. Jalankan setelah stage6.sql.
-- difficulty: beginner = Easy, intermediate = Medium, advanced = Hard. xp = poin maksimal.
-- Butuh migrasi 012 (match_mode 'function'). input test = pemanggilan, expected = nilai return.


INSERT INTO exercises (slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
                       input_format, output_format, starter_code, solution_code,
                       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns,
                       stage_id, is_public, penalty_percent)
SELECT v.*, s.id, true, 30
FROM (VALUES
('modul-6-tantangan-1', $q$Meja Kalkulator (Menu & Input)$q$, $q$Buat fungsi menu_kalkulator(pilihan) yang me-return list baris tampilan menu kalkulator sederhana, diikuti baris "Anda memilih menu: <pilihan>". Baris menu (berurutan):
=== KALKULATOR SEDERHANA ===
1. Tambah (+)
2. Kurang (-)
3. Kali (*)
4. Bagi (/)
5. Keluar
============================$q$, $q$Setelah keluar dari Kastel OOP, kamu tiba di Ruang Terakhir PyVenture: Meja Kalkulator. Penjaga ruang berkata, "Tampilkan menu, lalu minta user memilih. Itulah fondasi kalkulatormu!"$q$,
 'beginner', 1, 10, 5,
 $q$Parameter pilihan: string "1" sampai "5".$q$, $q$Return list 8 string: 7 baris menu + "Anda memilih menu: <pilihan>".$q$,
 $q$def menu_kalkulator(pilihan):
    # Tulis kode kamu di sini
    pass
$q$, $q$def menu_kalkulator(pilihan):
    menu = [
        "=== KALKULATOR SEDERHANA ===",
        "1. Tambah (+)",
        "2. Kurang (-)",
        "3. Kali (*)",
        "4. Bagi (/)",
        "5. Keluar",
        "============================",
    ]
    menu.append("Anda memilih menu: " + pilihan)
    return menu
$q$,
 $q$Tepat! Meja Kalkulator terbuka! Menu ditampilkan dengan print(), pilihan diterima dengan input(). Ini adalah fondasi antarmuka kalkulator di PyVenture.$q$, $q$Susun semua baris menu dalam list (perhatikan jumlah tanda = di baris pertama dan terakhir), lalu tambahkan baris pilihan.$q$,
 ARRAY[$q$return$q$]::text[], '{}'::text[]),
('modul-6-tantangan-2', $q$Lorong Percabangan (Logika If/Elif)$q$, $q$Buat fungsi hitung(pilihan, angka1, angka2). Semua parameter berupa string (seperti hasil input()). Ubah angka dengan float(), lalu gunakan if/elif: pilihan "1" me-return angka1 + angka2, pilihan "2" me-return angka1 - angka2. Pilihan lain me-return "Pilihan tidak valid!".$q$, $q$Kamu memasuki Lorong Percabangan di PyVenture. Di sini, setiap pilihan menu bercabang ke operasi yang berbeda. Penjaga lorong berkata, "Gunakan if/elif untuk memilih operasi yang tepat!"$q$,
 'beginner', 2, 10, 5,
 $q$Parameter pilihan: string ("1" atau "2").
Parameter angka1, angka2: string angka.$q$, $q$Return hasil (float) atau "Pilihan tidak valid!".$q$,
 $q$def hitung(pilihan, angka1, angka2):
    # Tulis kode kamu di sini
    pass
$q$, $q$def hitung(pilihan, angka1, angka2):
    a = float(angka1)
    b = float(angka2)
    if pilihan == "1":
        return a + b
    elif pilihan == "2":
        return a - b
    else:
        return "Pilihan tidak valid!"
$q$,
 $q$Tepat! Lorong Percabangan terlewati! float() mengubah input string menjadi angka desimal agar bisa dihitung. Percabangan memilih operasi sesuai pilihan.$q$, $q$Parameter masih string: ubah dengan float() dulu. Bandingkan pilihan dengan string "1" / "2".$q$,
 ARRAY[$q$float($q$, $q$elif$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-6-tantangan-3', $q$Ruang Fungsi (Fungsi dengan Return)$q$, $q$Buat fungsi tambah(a, b) dan kurang(a, b) yang masing-masing me-return hasil operasinya.$q$, $q$Kamu memasuki Ruang Fungsi di PyVenture. Di sini, logika perhitungan dipindahkan ke dalam fungsi agar kode tidak berulang. Penjaga ruang berkata, "Buat fungsi yang mengembalikan nilai, bukan mencetak!"$q$,
 'beginner', 3, 10, 5,
 $q$Parameter a, b: angka (int atau float).$q$, $q$tambah → a + b, kurang → a - b.$q$,
 $q$def tambah(a, b):
    pass


def kurang(a, b):
    pass
$q$, $q$def tambah(a, b):
    return a + b


def kurang(a, b):
    return a - b
$q$,
 $q$Tepat! Ruang Fungsi terbuka! Fungsi tambah dan kurang mengembalikan nilai yang bisa langsung dicetak. Ini menghindari duplikasi kode.$q$, $q$Kedua fungsi harus memakai return, bukan print.$q$,
 ARRAY[$q$def $q$, $q$return$q$]::text[], '{}'::text[]),
('modul-6-tantangan-4', $q$Menara Perulangan (While & Validasi)$q$, $q$Buat fungsi proses_input(data) yang menerima list string (anggap tiap elemen adalah satu kali input user). Proses elemen satu per satu memakai while True:
- Jika elemen "stop": tambahkan "Selesai" ke hasil lalu berhenti (break).
- Jika bukan angka (validasi replace('.', '', 1).isdigit() gagal): tambahkan "Input harus berupa angka!" lalu lanjut (continue).
- Jika angka: tambahkan "Angka: <angka>" dengan angka dalam float (mis. Angka: 10.0).
Return list hasilnya. Elemen setelah "stop" diabaikan; data selalu mengandung "stop".$q$, $q$Kamu memasuki Menara Perulangan di PyVenture. Di sini, kalkulator harus bisa digunakan berkali-kali tanpa restart. Penjaga menara berkata, "Gunakan while True dan break, serta validasi input dengan replace().isdigit()!"$q$,
 'intermediate', 4, 30, 15,
 $q$Parameter data: list string, mengandung "stop".$q$, $q$Return list string, satu baris untuk setiap input yang diproses.$q$,
 $q$def proses_input(data):
    # Tulis kode kamu di sini
    pass
$q$, $q$def proses_input(data):
    hasil = []
    i = 0
    while True:
        teks = data[i]
        i += 1
        if teks == "stop":
            hasil.append("Selesai")
            break
        if not teks.replace('.', '', 1).isdigit():
            hasil.append("Input harus berupa angka!")
            continue
        angka = float(teks)
        hasil.append("Angka: " + str(angka))
    return hasil
$q$,
 $q$Tepat! Menara Perulangan terlewati! while True membuat loop berjalan terus; break keluar saat "stop"; continue melewati input tidak valid; replace('.', '', 1).isdigit() mengecek apakah string hanya berisi angka (termasuk satu titik desimal).$q$, $q$Gunakan indeks yang bertambah setiap putaran while True, break saat "stop", dan continue untuk input yang bukan angka.$q$,
 ARRAY[$q$while True$q$, $q$break$q$, $q$continue$q$, $q$isdigit()$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-6-tantangan-5', $q$Ruang Aman (Pembagian Aman)$q$, $q$Buat fungsi bagi(a, b) yang me-return "Error: Pembagian dengan nol!" jika b == 0, dan me-return hasil a / b jika tidak.$q$, $q$Kamu memasuki Ruang Aman di PyVenture. Di sini, pembagian dengan nol tidak diperbolehkan. Penjaga ruang berkata, "Cek dulu apakah pembagi nol sebelum membagi!"$q$,
 'intermediate', 5, 30, 15,
 $q$Parameter a, b: angka.$q$, $q$Return hasil pembagian, atau "Error: Pembagian dengan nol!".$q$,
 $q$def bagi(a, b):
    # Tulis kode kamu di sini
    pass
$q$, $q$def bagi(a, b):
    if b == 0:
        return "Error: Pembagian dengan nol!"
    return a / b
$q$,
 $q$Tepat! Ruang Aman terlewati! Pengecekan if b == 0 mencegah ZeroDivisionError. Fungsi mengembalikan pesan error alih-alih crash.$q$, $q$Cek b == 0 lebih dulu dan return pesan error, baru return a / b.$q$,
 ARRAY[$q$def bagi$q$, $q$== 0$q$, $q$return$q$]::text[], '{}'::text[]),
('modul-6-tantangan-6', $q$Puncak Kalkulator (Class Kalkulator + Riwayat)$q$, $q$Buat class Kalkulator dengan:
1. __init__(self) yang menginisialisasi self.riwayat = [] (List).
2. Method hitung(self, a, b, operator) yang menghitung sesuai operator (+, -, *, /) dan me-return hasilnya. Jika b == 0 pada pembagian, return "Error: Pembagian dengan nol!". Jika operator tidak valid, return "Operator tidak valid". Simpan setiap perhitungan berhasil ke self.riwayat sebagai Dictionary {"angka1": a, "operator": operator, "angka2": b, "hasil": hasil}.
3. Method tampilkan_riwayat(self) yang me-return list baris: "--- Riwayat Perhitungan ---" lalu setiap riwayat dengan format <angka1> <operator> <angka2> = <hasil>, atau ["Belum ada riwayat perhitungan."] jika kosong.
Penilaian memakai := (walrus) untuk memakai object yang sama, mis. [(k := Kalkulator()).hitung(10, 5, "+"), k.tampilkan_riwayat()].$q$, $q$Inilah tantangan terakhir di PyVenture! Kamu tiba di Puncak Kalkulator. Di sini, kamu harus menggabungkan seluruh materi Modul 1–5: input/output, percabangan, perulangan, fungsi, struktur data (List & Dictionary), dan OOP. Kamu akan membangun class Kalkulator yang menyimpan riwayat perhitungan.$q$,
 'advanced', 6, 50, 45,
 $q$Kalkulator() tanpa parameter. hitung(a, b, operator): a dan b angka, operator string.$q$, $q$hitung → hasil atau pesan error; tampilkan_riwayat → list string.$q$,
 $q$class Kalkulator:
    def __init__(self):
        pass

    def hitung(self, a, b, operator):
        pass

    def tampilkan_riwayat(self):
        pass
$q$, $q$class Kalkulator:
    def __init__(self):
        self.riwayat = []

    def hitung(self, a, b, operator):
        if operator == "+":
            hasil = a + b
        elif operator == "-":
            hasil = a - b
        elif operator == "*":
            hasil = a * b
        elif operator == "/":
            if b == 0:
                return "Error: Pembagian dengan nol!"
            hasil = a / b
        else:
            return "Operator tidak valid"
        self.riwayat.append({"angka1": a, "operator": operator, "angka2": b, "hasil": hasil})
        return hasil

    def tampilkan_riwayat(self):
        if not self.riwayat:
            return ["Belum ada riwayat perhitungan."]
        baris = ["--- Riwayat Perhitungan ---"]
        for r in self.riwayat:
            baris.append(f"{r['angka1']} {r['operator']} {r['angka2']} = {r['hasil']}")
        return baris
$q$,
 $q$Tepat! Puncak Kalkulator terbuka! Class Kalkulator menyimpan riwayat dalam List of Dictionary. Setiap perhitungan valid disimpan; error pembagian nol tidak disimpan. Selamat, kamu resmi menjadi Grandmaster Coder! 🎉$q$, $q$self.riwayat adalah List; setiap entri Dictionary. Pesan error di-return sebelum append sehingga tidak masuk riwayat.$q$,
 ARRAY[$q$class Kalkulator$q$, $q$self.riwayat$q$, $q$append($q$, $q$def hitung$q$, $q$def tampilkan_riwayat$q$, $q$return$q$]::text[], '{}'::text[])
) AS v(slug, title, description, story, difficulty, order_index, xp, estimated_minutes,
       input_format, output_format, starter_code, solution_code,
       feedback_correct, feedback_wrong, required_patterns, forbidden_patterns)
CROSS JOIN stages s
WHERE s.slug = 'modul-6'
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
WHERE exercise_id IN (SELECT id FROM exercises WHERE slug LIKE 'modul-6-tantangan-%');

INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, v.mode
FROM (VALUES
('modul-6-tantangan-1', 1, $q$menu_kalkulator("1")$q$, $q$['=== KALKULATOR SEDERHANA ===', '1. Tambah (+)', '2. Kurang (-)', '3. Kali (*)', '4. Bagi (/)', '5. Keluar', '============================', 'Anda memilih menu: 1']$q$, false, $q$Memilih menu 1.$q$, 'function'),
('modul-6-tantangan-1', 2, $q$menu_kalkulator("5")$q$, $q$['=== KALKULATOR SEDERHANA ===', '1. Tambah (+)', '2. Kurang (-)', '3. Kali (*)', '4. Bagi (/)', '5. Keluar', '============================', 'Anda memilih menu: 5']$q$, false, $q$Memilih menu 5.$q$, 'function'),
('modul-6-tantangan-1', 3, $q$menu_kalkulator("3")$q$, $q$['=== KALKULATOR SEDERHANA ===', '1. Tambah (+)', '2. Kurang (-)', '3. Kali (*)', '4. Bagi (/)', '5. Keluar', '============================', 'Anda memilih menu: 3']$q$, true, $q$Memilih menu 3.$q$, 'function'),
('modul-6-tantangan-1', 4, $q$len(menu_kalkulator("2"))$q$, $q$8$q$, true, $q$Tepat 8 baris.$q$, 'function'),
('modul-6-tantangan-2', 1, $q$hitung("1", "10", "5")$q$, $q$15$q$, false, $q$Tambah → 15.0.$q$, 'function'),
('modul-6-tantangan-2', 2, $q$hitung("2", "10", "5")$q$, $q$5$q$, false, $q$Kurang → 5.0.$q$, 'function'),
('modul-6-tantangan-2', 3, $q$hitung("9", "1", "1")$q$, $q$'Pilihan tidak valid!'$q$, true, $q$Pilihan tidak valid.$q$, 'function'),
('modul-6-tantangan-2', 4, $q$hitung("1", "2.5", "0.25")$q$, $q$2.75$q$, true, $q$Angka desimal.$q$, 'function'),
('modul-6-tantangan-2', 5, $q$hitung("2", "3", "10")$q$, $q$-7$q$, true, $q$Hasil negatif.$q$, 'function'),
('modul-6-tantangan-3', 1, $q$[tambah(10, 5), kurang(10, 5)]$q$, $q$[15, 5]$q$, false, $q$10 dan 5.$q$, 'function'),
('modul-6-tantangan-3', 2, $q$[tambah(20, 8), kurang(20, 8)]$q$, $q$[28, 12]$q$, false, $q$20 dan 8.$q$, 'function'),
('modul-6-tantangan-3', 3, $q$[tambah(1.5, 0.5), kurang(1.5, 0.5)]$q$, $q$[2, 1]$q$, true, $q$Angka desimal.$q$, 'function'),
('modul-6-tantangan-3', 4, $q$[tambah(-3, 3), kurang(-3, 3)]$q$, $q$[0, -6]$q$, true, $q$Angka negatif.$q$, 'function'),
('modul-6-tantangan-4', 1, $q$proses_input(["10", "abc", "3.5", "stop"])$q$, $q$['Angka: 10.0', 'Input harus berupa angka!', 'Angka: 3.5', 'Selesai']$q$, false, $q$Campuran angka dan teks.$q$, 'function'),
('modul-6-tantangan-4', 2, $q$proses_input(["abc", "stop"])$q$, $q$['Input harus berupa angka!', 'Selesai']$q$, false, $q$Hanya teks.$q$, 'function'),
('modul-6-tantangan-4', 3, $q$proses_input(["1.2.3", "7", "stop"])$q$, $q$['Input harus berupa angka!', 'Angka: 7.0', 'Selesai']$q$, true, $q$Dua titik bukan angka.$q$, 'function'),
('modul-6-tantangan-4', 4, $q$proses_input(["stop", "5"])$q$, $q$['Selesai']$q$, true, $q$Berhenti di stop pertama.$q$, 'function'),
('modul-6-tantangan-4', 5, $q$proses_input(["0", "-4", "stop"])$q$, $q$['Angka: 0.0', 'Input harus berupa angka!', 'Selesai']$q$, true, $q$Tanda minus gagal isdigit().$q$, 'function'),
('modul-6-tantangan-5', 1, $q$bagi(10, 0)$q$, $q$'Error: Pembagian dengan nol!'$q$, false, $q$Pembagian dengan nol.$q$, 'function'),
('modul-6-tantangan-5', 2, $q$bagi(10, 2)$q$, $q$5$q$, false, $q$10 / 2 = 5.0.$q$, 'function'),
('modul-6-tantangan-5', 3, $q$bagi(7, 2)$q$, $q$3.5$q$, true, $q$Hasil desimal.$q$, 'function'),
('modul-6-tantangan-5', 4, $q$bagi(0, 5)$q$, $q$0$q$, true, $q$Pembilang nol.$q$, 'function'),
('modul-6-tantangan-5', 5, $q$bagi(-9, 3)$q$, $q$-3$q$, true, $q$Hasil negatif.$q$, 'function'),
('modul-6-tantangan-6', 1, $q$[(k := Kalkulator()).hitung(10, 5, "+"), k.tampilkan_riwayat()]$q$, $q$[15, ['--- Riwayat Perhitungan ---', '10 + 5 = 15']]$q$, false, $q$Satu perhitungan berhasil.$q$, 'function'),
('modul-6-tantangan-6', 2, $q$[(k := Kalkulator()).hitung(10, 0, "/"), k.tampilkan_riwayat()]$q$, $q$['Error: Pembagian dengan nol!', ['Belum ada riwayat perhitungan.']]$q$, false, $q$Error pembagian nol tidak disimpan.$q$, 'function'),
('modul-6-tantangan-6', 3, $q$[(k := Kalkulator()).hitung(6, 3, "*"), k.hitung(8, 2, "-"), k.tampilkan_riwayat()]$q$, $q$[18, 6, ['--- Riwayat Perhitungan ---', '6 * 3 = 18', '8 - 2 = 6']]$q$, true, $q$Dua perhitungan tersimpan berurutan.$q$, 'function'),
('modul-6-tantangan-6', 4, $q$[(k := Kalkulator()).hitung(4, 2, "%"), k.riwayat]$q$, $q$['Operator tidak valid', []]$q$, true, $q$Operator tidak valid tidak masuk riwayat.$q$, 'function'),
('modul-6-tantangan-6', 5, $q$[(k := Kalkulator()).hitung(9, 4, "/"), k.riwayat]$q$, $q$[2.25, [{'angka1': 9, 'angka2': 4, 'hasil': 2.25, 'operator': '/'}]]$q$, true, $q$Isi Dictionary riwayat.$q$, 'function')
) AS v(slug, pos, input, expected, hidden, descr, mode)
JOIN exercises e ON e.slug = v.slug;

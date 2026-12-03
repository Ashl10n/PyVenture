
-- Seed Modul 6: Proyek Akhir (Kalkulator) (5 sub-materi)
-- Sumber: MATERI PROMNET MODUL 6. Aman dijalankan ulang.
-- Butuh: migrasi 011 + seed/00_hapus_kurikulum_contoh.sql


-- Level 6 = Modul 6 (peta belajar: satu level satu modul)
INSERT INTO levels (number, title, description)
VALUES (6, $q$Modul 6: Proyek Akhir (Kalkulator)$q$, $q$Modul puncak: membangun kalkulator berbasis teks (CLI) secara bertahap dengan menggabungkan seluruh materi Modul 1-5, dari antarmuka, logika, fungsi, perulangan & validasi, hingga OOP.$q$)
ON CONFLICT (number) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;

INSERT INTO stages (level_id, slug, title, description, position,
                    module_number, chapter_title, learning_objectives,
                    total_minutes, quiz_question_count, quiz_pass_min)
SELECT l.id, 'modul-6', $q$Proyek Akhir (Kalkulator)$q$, $q$Modul puncak: membangun kalkulator berbasis teks (CLI) secara bertahap dengan menggabungkan seluruh materi Modul 1-5, dari antarmuka, logika, fungsi, perulangan & validasi, hingga OOP.$q$, 1,
       6, $q$Bab 6: Proyek Akhir (Kalkulator)$q$, ARRAY[$q$Menggabungkan materi dari Modul 1 hingga Modul 5 menjadi satu program utuh.$q$, $q$Merancang alur program (input, proses, output).$q$, $q$Menerapkan fungsi dan perulangan untuk membuat program yang interaktif.$q$, $q$Menangani kesalahan input sederhana agar program tidak crash.$q$]::text[],
       90, 5, 3
FROM levels l WHERE l.number = 6
ON CONFLICT (slug) DO UPDATE SET
    level_id            = EXCLUDED.level_id,
    title               = EXCLUDED.title,
    description         = EXCLUDED.description,
    position            = EXCLUDED.position,
    module_number       = EXCLUDED.module_number,
    chapter_title       = EXCLUDED.chapter_title,
    learning_objectives = EXCLUDED.learning_objectives,
    total_minutes       = EXCLUDED.total_minutes,
    quiz_question_count = EXCLUDED.quiz_question_count,
    quiz_pass_min       = EXCLUDED.quiz_pass_min;

-- Sub-materi (Markdown). Di-upsert per posisi supaya catatan & progres baca user tetap tersimpan.
INSERT INTO module_sections (stage_id, position, title, content)
SELECT s.id, v.pos, v.title, v.content
FROM (VALUES
(1, $q$Tahap 1: Perencanaan & Antarmuka$q$, $q$Tentukan bagaimana program berinteraksi dengan pengguna: `print()` untuk menampilkan menu dan `input()` untuk menerima masukan. *(Modul 1)*

```text
=== KALKULATOR SEDERHANA ===
1. Tambah (+)
2. Kurang (-)
3. Kali (*)
4. Bagi (/)
5. Keluar
============================
```

```python
print("=== KALKULATOR SEDERHANA ===")
print("1. Tambah (+)")
print("2. Kurang (-)")
print("3. Kali (*)")
print("4. Bagi (/)")
print("5. Keluar")
print("============================")

pilihan = input("Pilih menu (1-5): ")
angka1 = float(input("Masukkan angka pertama: "))
angka2 = float(input("Masukkan angka kedua: "))
```
> `input()` menghasilkan string. `float()` dipakai agar bisa menerima angka desimal.$q$),
(2, $q$Tahap 2: Logika Dasar$q$, $q$Gunakan percabangan `if/elif/else` untuk menjalankan operasi sesuai pilihan. *(Modul 1 & 2)*
```python
if pilihan == "1":
    print("Hasil:", angka1 + angka2)
elif pilihan == "2":
    print("Hasil:", angka1 - angka2)
elif pilihan == "3":
    print("Hasil:", angka1 * angka2)
elif pilihan == "4":
    if angka2 != 0:
        print("Hasil:", angka1 / angka2)
    else:
        print("Error: Tidak bisa membagi dengan nol!")
elif pilihan == "5":
    print("Terima kasih telah menggunakan kalkulator.")
else:
    print("Pilihan tidak valid!")
```$q$),
(3, $q$Tahap 3: Merapikan dengan Fungsi$q$, $q$Pindahkan logika perhitungan ke dalam fungsi yang mengembalikan nilai (`return`). *(Modul 4)*
```python
def tambah(a, b):
    return a + b

def kurang(a, b):
    return a - b

def kali(a, b):
    return a * b

def bagi(a, b):
    if b == 0:
        return "Error: Pembagian dengan nol!"
    return a / b
```$q$),
(4, $q$Tahap 4: Perulangan & Validasi$q$, $q$Bungkus seluruh proses dalam `while True` agar kalkulator bisa dipakai berkali-kali, gunakan `break` untuk keluar, dan validasi input dengan `replace()` + `isdigit()`. *(Modul 2)*
```python
while True:
    print("\n=== KALKULATOR SEDERHANA ===")
    print("1. Tambah (+)")
    print("2. Kurang (-)")
    print("3. Kali (*)")
    print("4. Bagi (/)")
    print("5. Keluar")

    pilihan = input("Pilih menu (1-5): ")
    if pilihan == "5":
        print("Terima kasih!")
        break
    if pilihan not in ["1", "2", "3", "4"]:
        print("Pilihan tidak valid. Silakan coba lagi.")
        continue

    angka1_input = input("Masukkan angka pertama: ")
    angka2_input = input("Masukkan angka kedua: ")

    # Validasi: cek apakah input angka (termasuk desimal)
    if not angka1_input.replace('.', '', 1).isdigit() or not angka2_input.replace('.', '', 1).isdigit():
        print("Input harus berupa angka!")
        continue

    angka1 = float(angka1_input)
    angka2 = float(angka2_input)

    if pilihan == "1":
        print("Hasil:", tambah(angka1, angka2))
    elif pilihan == "2":
        print("Hasil:", kurang(angka1, angka2))
    elif pilihan == "3":
        print("Hasil:", kali(angka1, angka2))
    elif pilihan == "4":
        print("Hasil:", bagi(angka1, angka2))
```$q$),
(5, $q$Tahap 5: Struktur Data & OOP$q$, $q$Sebagai tantangan tambahan, rapikan kalkulator dengan **Class** dan simpan riwayat perhitungan dalam **List of Dictionary**. *(Modul 3 & 5)*
```python
class Kalkulator:
    def __init__(self):
        self.riwayat = []   # List untuk menyimpan riwayat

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
        # Simpan ke riwayat (Dictionary)
        self.riwayat.append({"angka1": a, "operator": operator, "angka2": b, "hasil": hasil})
        return hasil

    def tampilkan_riwayat(self):
        if not self.riwayat:
            print("Belum ada riwayat perhitungan.")
        else:
            print("\n--- Riwayat Perhitungan ---")
            for r in self.riwayat:
                print(f"{r['angka1']} {r['operator']} {r['angka2']} = {r['hasil']}")

# --- Program Utama ---
calc = Kalkulator()
while True:
    print("\n1. Hitung | 2. Riwayat | 3. Keluar")
    menu = input("Pilih menu: ")
    if menu == "1":
        try:
            a = float(input("Angka pertama: "))
            op = input("Operator (+, -, *, /): ")
            b = float(input("Angka kedua: "))
            print("Hasil:", calc.hitung(a, b, op))
        except ValueError:
            print("Input harus angka!")
    elif menu == "2":
        calc.tampilkan_riwayat()
    elif menu == "3":
        print("Selesai.")
        break
    else:
        print("Menu tidak valid.")
```$q$)
) AS v(pos, title, content)
CROSS JOIN stages s
WHERE s.slug = 'modul-6'
ON CONFLICT (stage_id, position) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content;

DELETE FROM module_sections
WHERE stage_id = (SELECT id FROM stages WHERE slug = 'modul-6') AND position > 5;

-- Badge modul
UPDATE badges SET stage_id = (SELECT id FROM stages WHERE slug = 'modul-6')
WHERE code = 'grandmaster_coder';


-- Seed Modul 4: Fungsi & Modul (11 sub-materi)
-- Sumber: MATERI PROMNET MODUL 4. Aman dijalankan ulang.
-- Butuh: migrasi 011 + seed/00_hapus_kurikulum_contoh.sql


-- Level 4 = Modul 4 (peta belajar: satu level satu modul)
INSERT INTO levels (number, title, description)
VALUES (4, $q$Modul 4: Fungsi & Modul$q$, $q$Membuat kode lebih efisien dan terorganisir dengan fungsi (def, parameter, return, scope) serta memanfaatkan modul bawaan Python dan membuat modul sendiri.$q$)
ON CONFLICT (number) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;

INSERT INTO stages (level_id, slug, title, description, position,
                    module_number, chapter_title, learning_objectives,
                    total_minutes, quiz_question_count, quiz_pass_min)
SELECT l.id, 'modul-4', $q$Fungsi & Modul$q$, $q$Membuat kode lebih efisien dan terorganisir dengan fungsi (def, parameter, return, scope) serta memanfaatkan modul bawaan Python dan membuat modul sendiri.$q$, 1,
       4, $q$Bab 4: Fungsi & Modul$q$, ARRAY[$q$Memahami apa itu fungsi dan kenapa penting.$q$, $q$Membuat fungsi dengan def.$q$, $q$Menggunakan parameter dan return.$q$, $q$Memahami parameter default dan keyword argument.$q$, $q$Mengenal konsep scope (variabel lokal vs global).$q$, $q$Memahami apa itu modul & library.$q$, $q$Mengimpor modul dengan import.$q$, $q$Menggunakan modul bawaan Python (math, random, datetime).$q$, $q$Mengimpor sebagian fungsi dengan from ... import ....$q$, $q$Membuat modul sendiri.$q$]::text[],
       90, 5, 3
FROM levels l WHERE l.number = 4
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
(1, $q$Fungsi$q$, $q$**Fungsi** adalah blok kode bernama yang bisa dipanggil berulang kali. Tujuannya menghindari kode berulang (prinsip **DRY**, *Don't Repeat Yourself*).

Tanpa fungsi:
```python
print("Halo, Budi!")
print("Halo, Andi!")
print("Halo, Citra!")
```
Dengan fungsi:
```python
def sapa(nama):
    print("Halo,", nama)

sapa("Budi")
sapa("Andi")
sapa("Citra")
```$q$),
(2, $q$Membuat Fungsi dengan def$q$, $q$```python
def nama_fungsi(parameter):
    # blok kode
    return nilai
```
- `def` → kata kunci untuk mendefinisikan fungsi
- `nama_fungsi` → huruf kecil + `_`
- `parameter` → input fungsi (opsional)
- `return` → nilai yang dikembalikan (opsional)

```python
def sapa():
    print("Halo!")

sapa()            # Halo!

def sapa_nama(nama):
    print("Halo,", nama)

sapa_nama("Budi")  # Halo, Budi
```$q$),
(3, $q$Parameter & Return$q$, $q$**Parameter** adalah variabel input saat membuat fungsi; **argumen** adalah nilai yang dikirim saat memanggil fungsi. `return` mengembalikan nilai yang bisa disimpan atau dipakai lagi.
```python
def tambah(a, b):
    return a + b

hasil = tambah(3, 5)
print(hasil)            # 8
print(tambah(10, 20))   # 30
```

### print vs return
```python
def kuadrat_print(x):
    print(x * x)      # hanya menampilkan

def kuadrat_return(x):
    return x * x      # mengembalikan nilai

kuadrat_print(5)              # 25
hasil = kuadrat_return(5)
print(hasil + 1)              # 26
```

Fungsi tanpa `return` otomatis mengembalikan `None`:
```python
def sapa(nama):
    print("Halo,", nama)

x = sapa("Budi")   # Halo, Budi
print(x)           # None
```$q$),
(4, $q$Parameter Default & Keyword Argument$q$, $q$**Parameter default** memberi nilai bawaan jika argumen tidak dikirim:
```python
def sapa(nama, sapaan="Halo"):
    print(sapaan + ",", nama)

sapa("Budi")                   # Halo, Budi
sapa("Andi", "Selamat pagi")   # Selamat pagi, Andi
```
**Keyword argument** mengirim argumen berdasarkan nama parameter (urutan bebas):
```python
def biodata(nama, umur):
    print(nama, "berumur", umur)

biodata(umur=20, nama="Budi")   # Budi berumur 20
```$q$),
(5, $q$Scope: Variabel Lokal vs Global$q$, $q$*Scope* adalah wilayah di mana variabel bisa diakses.
- **Variabel lokal** → dibuat di dalam fungsi, hanya berlaku di fungsi itu
- **Variabel global** → dibuat di luar fungsi, bisa diakses di mana saja

```python
x = 10   # global

def coba():
    x = 5   # lokal
    print("Dalam fungsi:", x)

coba()                 # Dalam fungsi: 5
print("Di luar:", x)   # Di luar: 10
```
> Hindari mengubah variabel global dari dalam fungsi. Lebih baik pakai parameter & return.

### Contoh lengkap
```python
def luas_persegi(sisi):
    return sisi * sisi

def rata_rata(a, b, c):
    return (a + b + c) / 3

print(luas_persegi(5))           # 25
print(rata_rata(80, 90, 70))     # 80.0
```$q$),
(6, $q$Modul & Library$q$, $q$**Modul** adalah file Python (`.py`) berisi kode, fungsi, variabel, atau class yang bisa dipakai ulang di file lain. **Library** adalah kumpulan modul: ada *standard library* (bawaan) dan *third-party* (dipasang lewat `pip`).

Manfaat modul: menghindari menulis ulang kode, kode lebih terorganisir, dan bisa dibagi ke proyek lain.$q$),
(7, $q$Mengimpor Modul$q$, $q$**Cara 1:** `import nama_modul`
```python
import math
print(math.sqrt(16))   # 4.0
print(math.pi)         # 3.141592653589793
```
**Cara 2:** `from modul import fungsi`
```python
from math import sqrt, pi
print(sqrt(25))   # 5.0
```
**Cara 3:** `import modul as alias`
```python
import math as m
print(m.sqrt(9))   # 3.0
```
> Hindari `from modul import *` karena bisa menimpa nama yang sudah ada.$q$),
(8, $q$Modul Bawaan yang Sering Dipakai$q$, $q$**math**, fungsi matematika:
```python
import math
print(math.sqrt(16))    # 4.0
print(math.floor(3.7))  # 3
print(math.ceil(3.2))   # 4
```
**random**, angka acak:
```python
import random
print(random.randint(1, 10))              # angka acak 1-10
print(random.choice(["a", "b", "c"]))     # pilih acak
random.seed(42)                           # seed agar hasil acak konsisten
```
**datetime**, tanggal & waktu:
```python
from datetime import datetime
sekarang = datetime.now()
print(sekarang.year, sekarang.month, sekarang.day)
```$q$),
(9, $q$Membuat Modul Sendiri$q$, $q$File `matematika.py`:
```python
def tambah(a, b):
    return a + b

def kali(a, b):
    return a * b
```
File `main.py`:
```python
import matematika
print(matematika.tambah(2, 3))   # 5
print(matematika.kali(4, 5))     # 20
```
> Kedua file harus berada di folder yang sama (atau modulnya ada di `sys.path`).$q$),
(10, $q$Error Handling dengan try/except$q$, $q$Program bisa *crash* jika terjadi error, misalnya `int("abc")`. Bungkus kode berisiko dengan `try`, dan tangani error dengan `except`.
```python
try:
    angka = int(input("Masukkan angka: "))
    print("Angka:", angka)
except ValueError:
    print("Input harus berupa angka!")
```

| Error | Penyebab |
|---|---|
| `ValueError` | Konversi gagal (`int("abc")`) |
| `ZeroDivisionError` | Bagi dengan nol (`10 / 0`) |
| `IndexError` | Indeks list di luar range |
| `KeyError` | Key dictionary tidak ada |
| `TypeError` | Operasi tipe data salah (`"a" + 1`) |

```python
try:
    a = float(input("Angka 1: "))
    b = float(input("Angka 2: "))
    print("Hasil:", a / b)
except ValueError:
    print("Input harus angka!")
except ZeroDivisionError:
    print("Tidak bisa bagi dengan nol!")
```$q$),
(11, $q$Method String yang Sering Dipakai$q$, $q$| Method | Fungsi | Contoh | Hasil |
|---|---|---|---|
| `.upper()` | Kapital semua | `"halo".upper()` | `"HALO"` |
| `.lower()` | Huruf kecil semua | `"HALO".lower()` | `"halo"` |
| `.strip()` | Hapus spasi di ujung | `" halo ".strip()` | `"halo"` |
| `.replace(lama, baru)` | Ganti substring | `"halo dunia".replace("dunia", "Budi")` | `"halo Budi"` |
| `.isdigit()` | Semua angka? | `"123".isdigit()` | `True` |
| `.isalpha()` | Semua huruf? | `"abc".isalpha()` | `True` |

### Trik validasi angka desimal (dipakai di Modul 6)
```python
data = "3.14"
if data.replace('.', '', 1).isdigit():
    print(float(data))   # 3.14
```
`replace('.', '', 1)` menghapus **satu** titik, sehingga `"3.14"` menjadi `"314"` dan `.isdigit()` bernilai True.$q$)
) AS v(pos, title, content)
CROSS JOIN stages s
WHERE s.slug = 'modul-4'
ON CONFLICT (stage_id, position) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content;

DELETE FROM module_sections
WHERE stage_id = (SELECT id FROM stages WHERE slug = 'modul-4') AND position > 11;

-- Badge modul
UPDATE badges SET stage_id = (SELECT id FROM stages WHERE slug = 'modul-4')
WHERE code = 'function_wizard';

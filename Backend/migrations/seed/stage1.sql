
-- Seed Modul 1: Python Dasar (6 sub-materi)
-- Sumber: MATERI PROMNET MODUL 1. Aman dijalankan ulang.
-- Butuh: migrasi 011 + seed/00_hapus_kurikulum_contoh.sql


-- Level 1 = Modul 1 (peta belajar: satu level satu modul)
INSERT INTO levels (number, title, description)
VALUES (1, $q$Modul 1: Python Dasar$q$, $q$Fondasi awal untuk mengenal Python dari nol: pengenalan Python, instalasi di berbagai sistem operasi, variabel dan tipe data, input, konversi tipe data, serta operator dasar.$q$)
ON CONFLICT (number) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;

INSERT INTO stages (level_id, slug, title, description, position,
                    module_number, chapter_title, learning_objectives,
                    total_minutes, quiz_question_count, quiz_pass_min)
SELECT l.id, 'modul-1', $q$Python Dasar$q$, $q$Fondasi awal untuk mengenal Python dari nol: pengenalan Python, instalasi di berbagai sistem operasi, variabel dan tipe data, input, konversi tipe data, serta operator dasar.$q$, 1,
       1, $q$Bab 1: Python Dasar$q$, ARRAY[$q$Memahami apa itu Python, sejarah singkat, dan alasan popularitasnya.$q$, $q$Melakukan instalasi Python di berbagai sistem operasi (Windows, Linux, Mac).$q$, $q$Menjalankan kode Python pertama.$q$, $q$Memahami konsep variabel dan aturan penulisannya.$q$, $q$Mengenali berbagai tipe data dasar dalam Python dan cara mengeceknya.$q$, $q$Menggunakan operator Aritmatika, Perbandingan, Penugasan, dan Logika serta memahami prioritas eksekusinya.$q$]::text[],
       90, 5, 3
FROM levels l WHERE l.number = 1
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
(1, $q$Pengenalan Python$q$, $q$Python adalah bahasa pemrograman interpretatif multiguna. Python menekankan **keterbacaan kode**, sehingga sangat cocok untuk pemula, bahkan yang belum pernah coding sama sekali.

Python pertama kali muncul pada tahun **1991**, dirancang oleh **Guido van Rossum**, dan sampai sekarang dikembangkan oleh Python Software Foundation. Hampir semua distro Linux sudah menyertakan Python secara bawaan.

### Kenapa Python begitu populer?
1. **Kecerdasan Buatan & Machine Learning**: TensorFlow, PyTorch, scikit-learn.
2. **Data Science & Analisis Data**: Pandas, NumPy, Matplotlib.
3. **Pengembangan Web**: Django, Flask, FastAPI.
4. **Otomasi & Scripting**: mengotomasi tugas repetitif.
5. **Internet of Things (IoT)**: Raspberry Pi dan perangkat embedded.

> Versi terbaru Python saat ini adalah Python 3.14, dengan peningkatan performa lewat JIT compiler, fitur lazy imports, dan tipe bawaan baru seperti `frozendict`.

### Contoh sederhana
```python
print("Python sangat simpel")
```
Di akhir baris tidak perlu tanda titik koma `;` seperti di bahasa C atau Java.$q$),
(2, $q$Instalasi Python$q$, $q$Sebelum mulai coding, instal Python dulu. Versi stabil terbaru adalah Python 3.14.

### Windows
1. Kunjungi halaman download Python untuk Windows.
2. Download installer Python 3.14 (64-bit).
3. Klik 2x file installer.
4. **Penting:** centang opsi **"Add Python to PATH"** di awal instalasi.
5. Ikuti langkah instalasi sampai selesai.

### Linux
1. Download Python versi terbaru (zip untuk Unix/Linux), lalu ekstrak.
2. (Opsional) Edit `Modules/Setup` untuk kustomisasi.
3. Jalankan `./configure`, lalu `make`, lalu `make install`.

Python akan terpasang di `/usr/local/bin` dan library di `/usr/local/lib/pythonXX`.

> Banyak distro Linux sudah punya Python. Cek dulu dengan `python3 --version`.

### Mac OS
Download installer Python untuk Macintosh, buka, lalu ikuti langkah instalasi. Mac biasanya punya Python bawaan yang versinya lebih lama, jadi sebaiknya instal versi terbaru.

### Verifikasi instalasi
```bash
python --version
```
Kalau muncul `Python 3.14.x`, Python sudah siap dipakai.

### Kode pertama
Buat file `halo.py`:
```python
print("Halo, dunia!")
print("Saya sedang belajar Python")
print(2 + 3)
```
Jalankan dengan `python halo.py`. Output:
```text
Halo, dunia!
Saya sedang belajar Python
5
```$q$),
(3, $q$Variabel & Tipe Data$q$, $q$**Variabel** adalah lokasi memori untuk menyimpan nilai. Di Python, variabel bersifat **dinamis**: tidak perlu mendeklarasikan tipe data, dan tipenya bisa berubah saat program berjalan.

### Aturan penulisan variabel
- Karakter pertama harus huruf atau garis bawah `_`.
- Karakter selanjutnya boleh huruf, `_`, atau angka.
- *Case-sensitive*: `namaDepan` dan `namadepan` adalah variabel berbeda.

```python
nama = "John Doe"
print(nama)          # John Doe

umur = 20
print(umur)          # 20
umur = "dua puluh satu"
print(umur)          # dua puluh satu

namaDepan = "Budi"
namaBelakang = "Susanto"
print(namaDepan + " " + namaBelakang)   # Budi Susanto

panjang = 10
lebar = 5
print(panjang * lebar)                  # 50
```

### Tipe data
| Tipe Data | Contoh | Penjelasan |
|---|---|---|
| Boolean | `True` / `False` | Benar atau salah |
| String | `"Ayo belajar Python"` | Teks, diapit `"` atau `'` |
| Integer | `25`, `1209` | Bilangan bulat |
| Float | `3.14`, `0.99` | Bilangan desimal |
| Hexadecimal | `0x9a` | Bilangan basis 16 |
| Complex | `1 + 5j` | Bilangan real & imajiner |
| List | `['xyz', 786, 2.23]` | Untaian data, bisa diubah |
| Tuple | `('xyz', 768, 2.23)` | Untaian data, tidak bisa diubah |
| Set | `{'apel', 'jeruk'}` | Data unik, tidak berurutan |
| Dictionary | `{'nama': 'adi', 'id': 2}` | Pasangan key dan value |

List, Tuple, Set, dan Dictionary dibahas lebih dalam di Modul 3.

### Mengecek tipe data dengan `type()`
```python
print(type(20))        # <class 'int'>
print(type(3.14))      # <class 'float'>
print(type("Halo"))    # <class 'str'>
print(type(True))      # <class 'bool'>
print(type([1, 2, 3])) # <class 'list'>
print(type({'a': 1}))  # <class 'dict'>
```$q$),
(4, $q$Menerima Input dari User$q$, $q$Gunakan `input()` agar program bisa menerima masukan dari user.

```python
nama = input("Masukkan nama kamu: ")
print("Halo,", nama)
```
Jika user mengetik `Budi`:
```text
Masukkan nama kamu: Budi
Halo, Budi
```

> **Penting:** `input()` selalu mengembalikan **string**, meskipun user mengetik angka.

```python
umur = input("Masukkan umur: ")
print(type(umur))   # <class 'str'>, bukan int!
```$q$),
(5, $q$Konversi Tipe Data (Casting)$q$, $q$Karena `input()` selalu menghasilkan string, ubah tipe datanya agar bisa dihitung.

| Fungsi | Mengubah ke | Contoh | Hasil |
|---|---|---|---|
| `int()` | Integer | `int("25")` | `25` |
| `float()` | Float | `float("3.14")` | `3.14` |
| `str()` | String | `str(100)` | `"100"` |
| `bool()` | Boolean | `bool(1)` | `True` |

**Salah (error):**
```python
umur = input("Umur: ")   # user ketik 20
umur = umur + 1          # ERROR! str + int tidak bisa
```
**Benar:**
```python
umur = int(input("Umur: "))   # user ketik 20
umur = umur + 1               # 21
print(umur)
```

### Menggabungkan string dan angka
```python
harga = 5000
print("Harga: " + str(harga))   # cara 1: str()
print("Harga:", harga)          # cara 2: koma (otomatis spasi)
print(f"Harga: {harga}")        # cara 3: f-string (paling rapi)
```$q$),
(6, $q$Operator$q$, $q$Operator memanipulasi nilai dari operan. Pada `3 + 2`, `3` dan `2` adalah operan, `+` adalah operator. Modul ini fokus pada 4 jenis operator yang paling sering dipakai.

### 1. Operator Aritmatika
| Operator | Contoh | Penjelasan |
|---|---|---|
| `+` | `1 + 3 = 4` | Menjumlahkan |
| `-` | `4 - 1 = 3` | Mengurangi |
| `*` | `2 * 4 = 8` | Mengalikan |
| `/` | `10 / 5 = 2.0` | Membagi |
| `%` | `11 % 2 = 1` | Sisa bagi |
| `**` | `8 ** 2 = 64` | Pangkat |
| `//` | `10 // 3 = 3` | Pembagian bulat |

```python
kue = 16
anak = 4
print("Setiap anak dapat:", kue / anak)   # 4.0
print("Sisa bagi:", 14 % 5)               # 4
```

### 2. Operator Perbandingan
Hasilnya selalu `True` atau `False`: `==`, `!=`, `>`, `<`, `>=`, `<=`.
```python
print(1 == 1)   # True
print(2 != 2)   # False
print(5 >= 3)   # True
```
> `=` untuk mengisi nilai, `==` untuk membandingkan. Jangan tertukar!

### 3. Operator Penugasan
| Operator | Contoh | Sama dengan |
|---|---|---|
| `=` | `a = 1` | isi a dengan 1 |
| `+=` | `a += 2` | `a = a + 2` |
| `-=` | `a -= 2` | `a = a - 2` |
| `*=` | `a *= 2` | `a = a * 2` |
| `/=` | `a /= 4` | `a = a / 4` |
| `//=` | `a //= 3` | `a = a // 3` |

```python
skor = 10
skor += 5    # 15
skor -= 3    # 12
skor *= 2    # 24
skor //= 5   # 4
```

### 4. Operator Logika
| Operator | Hasil True jika... |
|---|---|
| `and` | Kedua kondisi True |
| `or` | Salah satu kondisi True |
| `not` | Membalik nilai |

```python
umur = 20
punya_ktp = True
print(umur >= 17 and punya_ktp)   # True
print(not punya_ktp)              # False
```

### 5. Prioritas eksekusi
Urutan utama: `**` → `*`, `/`, `%`, `//` → `+`, `-` → perbandingan → `not`, `and`, `or`.
```python
print(2 + 3 * 4)     # 14, karena * dikerjakan dulu
print((2 + 3) * 4)   # 20, kurung mengubah prioritas
```
> Kalau ragu soal prioritas, pakai tanda kurung `()` agar jelas.$q$)
) AS v(pos, title, content)
CROSS JOIN stages s
WHERE s.slug = 'modul-1'
ON CONFLICT (stage_id, position) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content;

DELETE FROM module_sections
WHERE stage_id = (SELECT id FROM stages WHERE slug = 'modul-1') AND position > 6;

-- Badge modul
UPDATE badges SET stage_id = (SELECT id FROM stages WHERE slug = 'modul-1')
WHERE code = 'python_pioneer';


-- Seed Modul 2: Struktur Kontrol (8 sub-materi)
-- Sumber: MATERI PROMNET MODUL 2. Aman dijalankan ulang.
-- Butuh: migrasi 011 + seed/00_hapus_kurikulum_contoh.sql


-- Level 2 = Modul 2 (peta belajar: satu level satu modul)
INSERT INTO levels (number, title, description)
VALUES (2, $q$Modul 2: Struktur Kontrol$q$, $q$Mengatur alur eksekusi program dengan percabangan (if/elif/else) untuk mengambil keputusan dan perulangan (for, while, nested loop, break, continue) untuk mengulang kode.$q$)
ON CONFLICT (number) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;

INSERT INTO stages (level_id, slug, title, description, position,
                    module_number, chapter_title, learning_objectives,
                    total_minutes, quiz_question_count, quiz_pass_min)
SELECT l.id, 'modul-2', $q$Struktur Kontrol$q$, $q$Mengatur alur eksekusi program dengan percabangan (if/elif/else) untuk mengambil keputusan dan perulangan (for, while, nested loop, break, continue) untuk mengulang kode.$q$, 1,
       2, $q$Bab 2: Struktur Kontrol$q$, ARRAY[$q$Memahami cara membuat percabangan dengan if.$q$, $q$Menggunakan elif dan else.$q$, $q$Menggabungkan kondisi dengan operator logika.$q$, $q$Mengetahui nilai apa saja yang dianggap False.$q$, $q$Memahami konsep perulangan di Python.$q$, $q$Menggunakan for loop untuk iterasi yang jumlahnya jelas.$q$, $q$Menggunakan while loop untuk iterasi berdasarkan kondisi.$q$, $q$Menggunakan nested loop (loop di dalam loop).$q$, $q$Menggunakan break dan continue.$q$]::text[],
       90, 5, 3
FROM levels l WHERE l.number = 2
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
(1, $q$Percabangan$q$, $q$**Percabangan** dipakai untuk membuat keputusan: menjalankan blok kode berbeda berdasarkan kondisi yang bernilai benar (*true*) atau salah (*false*).

```python
if kondisi:
    # dijalankan jika kondisi True
```

> **Penting:** Python memakai **indentasi** (biasanya 4 spasi) untuk menandai blok kode, bukan `{ }`. Salah indentasi = `IndentationError`.$q$),
(2, $q$if, elif, else$q$, $q$- `if` → kondisi pertama
- `elif` → kondisi alternatif (bisa banyak)
- `else` → dijalankan jika semua kondisi di atas False

```python
nilai = 85
if nilai >= 90:
    print("Grade A")
elif nilai >= 80:
    print("Grade B")
elif nilai >= 70:
    print("Grade C")
else:
    print("Grade D")
```
Output: `Grade B`, karena 85 tidak ≥ 90, tapi ≥ 80.

> Python mengecek dari atas ke bawah. Begitu ada yang True, blok itu dijalankan dan sisanya dilewati.$q$),
(3, $q$Kondisi dengan Operator Logika$q$, $q$Kondisi bisa digabung dengan `and`, `or`, `not`:
```python
umur = 20
punya_ktp = True
if umur >= 17 and punya_ktp:
    print("Boleh membuat SIM")
else:
    print("Belum boleh membuat SIM")
```

### Nilai yang dianggap False
`0`, `""` (string kosong), `[]`, `None`, dan `False`. Selain itu dianggap True.
```python
if "Halo":
    print("String tidak kosong = True")
if 0:
    print("Tidak akan tercetak")
```

### Contoh lengkap
```python
angka = 7
if angka % 2 == 0:
    print(angka, "adalah bilangan genap")
else:
    print(angka, "adalah bilangan ganjil")

nilai = 75
if nilai >= 75:
    print("Lulus")
else:
    print("Tidak lulus")
```
Output:
```text
7 adalah bilangan ganjil
Lulus
```$q$),
(4, $q$Perulangan$q$, $q$**Perulangan** (*looping*) mengeksekusi blok kode secara berulang-ulang sampai suatu kondisi terpenuhi. Python punya dua jenis utama: `for` dan `while`.$q$),
(5, $q$For Loop$q$, $q$`for` dipakai saat jumlah iterasi sudah diketahui atau untuk mengiterasi elemen kumpulan data.
```python
for variabel in urutan:
    # blok kode yang diulang
```

### Menggunakan `range()`
| Penulisan | Menghasilkan |
|---|---|
| `range(5)` | 0, 1, 2, 3, 4 |
| `range(1, 6)` | 1, 2, 3, 4, 5 |
| `range(0, 10, 2)` | 0, 2, 4, 6, 8 |

Angka akhir **tidak termasuk**.
```python
for i in range(5):
    print(i)
```

### Mengulang list & string
```python
buah = ["apel", "jeruk", "mangga"]
for b in buah:
    print(b)

for huruf in "Halo":
    print(huruf)
```$q$),
(6, $q$While Loop$q$, $q$`while` mengulang blok kode **selama** kondisi bernilai True. Cocok saat jumlah iterasi tidak pasti.
```python
i = 1
while i <= 5:
    print(i)
    i += 1   # WAJIB: tanpa ini, loop tak berhenti
```

> Hati-hati *infinite loop*! Pastikan ada perubahan yang membuat kondisi akhirnya False.

| For Loop | While Loop |
|---|---|
| Jumlah iterasi diketahui | Jumlah iterasi tidak pasti |
| Iterasi elemen/range | Berhenti saat kondisi False |$q$),
(7, $q$Nested Loop$q$, $q$**Nested loop** adalah loop di dalam loop. Untuk setiap iterasi loop luar, loop dalam berjalan penuh.
```python
for i in range(1, 4):
    for j in range(1, 3):
        print(f"i={i}, j={j}")
```
Total iterasi = 3 × 2 = 6.

### Contoh: segitiga
```python
for i in range(1, 5):
    for j in range(i):
        print("=", end="")
    print()
```
```text
=
==
===
====
```

### Contoh: tabel perkalian
```python
for i in range(1, 4):
    for j in range(1, 4):
        print(i * j, end=" ")
    print()
```
```text
1 2 3
2 4 6
3 6 9
```
> Nested loop sering dipakai untuk data 2 dimensi (matriks, tabel) atau pola. Hati-hati performa jika kedua loop besar.$q$),
(8, $q$break dan continue$q$, $q$- `break` → keluar dari loop seketika
- `continue` → lewati sisa blok, lanjut ke iterasi berikutnya

```python
# break: berhenti saat i == 3
i = 1
while i <= 5:
    if i == 3:
        break
    print(i)
    i += 1
# Output: 1, 2

# continue: lewati angka 3
i = 0
while i < 5:
    i += 1
    if i == 3:
        continue
    print(i)
# Output: 1, 2, 4, 5
```
> Di nested loop, `break` hanya keluar dari loop paling dalam.$q$)
) AS v(pos, title, content)
CROSS JOIN stages s
WHERE s.slug = 'modul-2'
ON CONFLICT (stage_id, position) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content;

DELETE FROM module_sections
WHERE stage_id = (SELECT id FROM stages WHERE slug = 'modul-2') AND position > 8;

-- Badge modul
UPDATE badges SET stage_id = (SELECT id FROM stages WHERE slug = 'modul-2')
WHERE code = 'logic_master';

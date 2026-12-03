
-- Seed Modul 3: Struktur Data (15 sub-materi)
-- Sumber: MATERI PROMNET MODUL 3. Aman dijalankan ulang.
-- Butuh: migrasi 011 + seed/00_hapus_kurikulum_contoh.sql


-- Level 3 = Modul 3 (peta belajar: satu level satu modul)
INSERT INTO levels (number, title, description)
VALUES (3, $q$Modul 3: Struktur Data$q$, $q$Menyimpan dan mengelola kumpulan data dengan List, Tuple, Set, dan Dictionary: mengakses, mengubah, menambah, menghapus, dan memilih struktur data yang tepat.$q$)
ON CONFLICT (number) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;

INSERT INTO stages (level_id, slug, title, description, position,
                    module_number, chapter_title, learning_objectives,
                    total_minutes, quiz_question_count, quiz_pass_min)
SELECT l.id, 'modul-3', $q$Struktur Data$q$, $q$Menyimpan dan mengelola kumpulan data dengan List, Tuple, Set, dan Dictionary: mengakses, mengubah, menambah, menghapus, dan memilih struktur data yang tepat.$q$, 1,
       3, $q$Bab 3: Struktur Data$q$, ARRAY[$q$Memahami List sebagai struktur data paling dasar dan serbaguna.$q$, $q$Mengakses, mengubah, dan menghapus elemen List.$q$, $q$Mengenal operasi dasar List (concatenation, repetition, membership).$q$, $q$Memahami Tuple dan perbedaannya dengan List.$q$, $q$Mengetahui kapan memakai List vs Tuple.$q$, $q$Memahami Set dan ciri-cirinya (unik, tidak berurutan).$q$, $q$Melakukan operasi dasar pada Set.$q$, $q$Memahami Dictionary sebagai pasangan key-value.$q$, $q$Mengakses, menambah, mengubah, dan menghapus item Dictionary.$q$, $q$Mengenal fungsi & method built-in Dictionary.$q$]::text[],
       90, 5, 3
FROM levels l WHERE l.number = 3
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
(1, $q$List$q$, $q$Struktur data paling dasar di Python adalah urutan (*sequence*). Setiap elemen punya **indeks** yang dimulai dari **0**. List ditulis dengan `[]` dan isinya tidak harus sejenis.
```python
list1 = ['kimia', 'fisika', 1993, 2017]
list2 = [1, 2, 3, 4, 5]
list3 = ["a", "b", "c", "d"]
```
**Ciri List:** ditulis dengan `[]`, berurutan, bisa diubah (*mutable*), boleh berisi berbagai tipe data.$q$),
(2, $q$Mengakses Nilai dalam List$q$, $q$```python
list1 = ['fisika', 'kimia', 1993, 2017]
list2 = [1, 2, 3, 4, 5, 6, 7]
print(list1[0])      # fisika
print(list2[1:5])    # [2, 3, 4, 5]
```
Indeks negatif dihitung dari kanan:
```python
L = ['C++', 'Java', 'Python']
print(L[2])    # Python
print(L[-2])   # Java
print(L[1:])   # ['Java', 'Python']
```
> Batas akhir *slicing* tidak termasuk: `list2[1:5]` mengambil indeks 1, 2, 3, 4.$q$),
(3, $q$Update & Hapus Nilai dalam List$q$, $q$**Mengubah nilai:**
```python
data = ['fisika', 'kimia', 1993, 2017]
data[2] = 2001
print(data[2])   # 2001
```
**Menambah nilai** dengan `append()`:
```python
buah = ["apel", "jeruk"]
buah.append("mangga")
print(buah)   # ['apel', 'jeruk', 'mangga']
```
**Menghapus nilai:** `del` jika tahu indeksnya, `remove()` jika tahu nilainya.
```python
data = ['fisika', 'kimia', 1993, 2017]
del data[2]
print(data)            # ['fisika', 'kimia', 2017]
data.remove('kimia')
print(data)            # ['fisika', 2017]
```$q$),
(4, $q$Operasi Dasar pada List$q$, $q$| Ekspresi | Hasil | Penjelasan |
|---|---|---|
| `len([1, 2, 3, 4])` | `4` | Panjang |
| `[1, 2, 3] + [4, 5, 6]` | `[1, 2, 3, 4, 5, 6]` | Penggabungan |
| `['Halo!'] * 4` | `['Halo!', 'Halo!', 'Halo!', 'Halo!']` | Pengulangan |
| `2 in [1, 2, 3]` | `True` | Keanggotaan |
| `for x in [1, 2, 3]: print(x, end=' ')` | `1 2 3` | Iterasi |$q$),
(5, $q$Fungsi & Method Built-in List$q$, $q$| Fungsi | Penjelasan |
|---|---|
| `len(list)` | Panjang list |
| `max(list)` / `min(list)` | Nilai terbesar / terkecil |
| `list(seq)` | Mengubah tuple menjadi list |

| Method | Penjelasan |
|---|---|
| `append(obj)` | Menambahkan objek |
| `count(obj)` | Berapa kali obj muncul |
| `extend(seq)` | Menambahkan isi seq |
| `index(obj)` | Indeks pertama obj |
| `insert(index, obj)` | Menyisipkan di indeks tertentu |
| `pop()` | Hapus & kembalikan elemen (default: terakhir) |
| `remove(obj)` | Hapus berdasarkan nilai |
| `reverse()` | Membalik urutan |
| `sort()` | Mengurutkan |

```python
angka = [3, 1, 2]
angka.sort()
print(angka)            # [1, 2, 3]
angka.reverse()
print(angka)            # [3, 2, 1]
print(angka.count(2))   # 1
```$q$),
(6, $q$Tuple$q$, $q$**Tuple** sama seperti List, tetapi **tidak bisa diubah** (*immutable*). Tuple memakai `()`.
```python
tup1 = ('fisika', 'kimia', 1993, 2017)
tup2 = (1, 2, 3, 4, 5, 6, 7)
tup3 = "a", "b", "c", "d"   # kurung opsional
print(tup1[0])     # fisika
print(tup2[1:5])   # (2, 3, 4, 5)
```
- Tuple kosong: `()`
- Tuple satu nilai **wajib** pakai koma: `(50,)`$q$),
(7, $q$Update & Hapus pada Tuple$q$, $q$Elemen tuple tidak bisa diubah langsung. Solusinya, buat tuple baru:
```python
tup1 = (12, 34.56)
tup2 = ('abc', 'xyz')
# tup1[0] = 100  -> ERROR
tup3 = tup1 + tup2
print(tup3)   # (12, 34.56, 'abc', 'xyz')
```
Elemen individual tidak bisa dihapus, tetapi seluruh tuple bisa dihapus dengan `del`.

| Ekspresi | Hasil |
|---|---|
| `len((1, 2, 3))` | `3` |
| `(1, 2, 3) + (4, 5, 6)` | `(1, 2, 3, 4, 5, 6)` |
| `('Halo!',) * 4` | `('Halo!', 'Halo!', 'Halo!', 'Halo!')` |
| `3 in (1, 2, 3)` | `True` |

Fungsi built-in Tuple: `len()`, `max()`, `min()`, `tuple(seq)`.$q$),
(8, $q$Set$q$, $q$**Set** adalah kumpulan data **unik** yang **tidak berurutan**:
- Duplikat otomatis dihapus
- Tidak punya indeks (tidak bisa `[0]`)
- Ditulis dengan `{}`

```python
angka = {1, 2, 2, 3, 3, 3}
print(angka)   # {1, 2, 3}
```

| Operasi | Contoh | Keterangan |
|---|---|---|
| `add()` | `s.add(5)` | Tambah elemen |
| `remove()` | `s.remove(3)` | Hapus (error jika tidak ada) |
| `discard()` | `s.discard(3)` | Hapus (aman jika tidak ada) |
| `len()` | `len(s)` | Jumlah elemen |
| `\|` / `union()` | `a \| b` | Gabungan |
| `&` / `intersection()` | `a & b` | Irisan |

```python
a = {1, 2, 3}
b = {3, 4, 5}
print(a | b)   # {1, 2, 3, 4, 5}
print(a & b)   # {3}
```$q$),
(9, $q$Dictionary$q$, $q$**Dictionary** menyimpan data dalam pasangan **key: value**, dipisah koma, di dalam `{}`.
```python
data = {'Name': 'Zara', 'Age': 7, 'Class': 'First'}
```
Value boleh tipe apa pun, tetapi key harus tipe yang tidak berubah (string, angka, atau tuple).$q$),
(10, $q$Akses Nilai dalam Dictionary$q$, $q$```python
data = {'Name': 'Zara', 'Age': 7, 'Class': 'First'}
print(data['Name'])   # Zara
print(data['Age'])    # 7
```
Jika key tidak ada, akses dengan `[]` akan error. Gunakan `get()` agar aman:
```python
print(data.get('School'))   # None (tidak error)
```$q$),
(11, $q$Update Nilai Dictionary$q$, $q$```python
data = {'Name': 'Zara', 'Age': 7, 'Class': 'First'}
data['Age'] = 8                # ubah entri
data['School'] = "DPS School"  # tambah entri baru
print(data['Age'])      # 8
print(data['School'])   # DPS School
```$q$),
(12, $q$Hapus Elemen Dictionary$q$, $q$- `del data['key']` → hapus satu entri
- `data.clear()` → hapus semua entri
- `del data` → hapus seluruh dictionary

```python
data = {'Name': 'Zara', 'Age': 7, 'Class': 'First'}
del data['Name']
data.clear()
```$q$),
(13, $q$Fungsi & Method Built-in Dictionary$q$, $q$| Fungsi | Penjelasan |
|---|---|
| `len(dict)` | Jumlah item |
| `str(dict)` | Representasi string |
| `type(variable)` | Tipe variabel |

| Method | Penjelasan |
|---|---|
| `clear()` | Hapus semua elemen |
| `copy()` | Salinan dictionary |
| `get(key, default=None)` | Nilai berdasarkan key, atau default |
| `items()` | Pasangan (key, value) |
| `keys()` | Daftar key |
| `values()` | Daftar value |
| `update(dict2)` | Tambahkan pasangan dari dict2 |
| `setdefault(key, default=None)` | Seperti get, tapi set default jika key belum ada |

```python
biodata = {"nama": "Budi", "umur": 20}
print(biodata.keys())       # dict_keys(['nama', 'umur'])
print(biodata.values())     # dict_values(['Budi', 20])
print(biodata.items())      # dict_items([('nama', 'Budi'), ('umur', 20)])
print(biodata.get("kota"))  # None
```$q$),
(14, $q$Iterasi Dictionary$q$, $q$```python
biodata = {"nama": "Budi", "umur": 20, "kota": "Jakarta"}

for key in biodata:
    print(key)

for key, value in biodata.items():
    print(f"{key}: {value}")
# nama: Budi
# umur: 20
# kota: Jakarta
```$q$),
(15, $q$Struktur Data Bersarang$q$, $q$Struktur data bisa berisi struktur data lain. Contoh paling umum: **List of Dictionary**.
```python
mahasiswa = [
    {"nama": "Budi", "nilai": 85},
    {"nama": "Ani", "nilai": 90},
    {"nama": "Citra", "nilai": 78},
]
print(mahasiswa[0]["nama"])   # Budi

for mhs in mahasiswa:
    print(f"{mhs['nama']} mendapat nilai {mhs['nilai']}")

mahasiswa.append({"nama": "Dodi", "nilai": 88})
print(len(mahasiswa))   # 4
```
Kegunaan: menyimpan riwayat, daftar transaksi, data tabel, dll. Ini dipakai di Modul 6 Tantangan 6!$q$)
) AS v(pos, title, content)
CROSS JOIN stages s
WHERE s.slug = 'modul-3'
ON CONFLICT (stage_id, position) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content;

DELETE FROM module_sections
WHERE stage_id = (SELECT id FROM stages WHERE slug = 'modul-3') AND position > 15;

-- Badge modul
UPDATE badges SET stage_id = (SELECT id FROM stages WHERE slug = 'modul-3')
WHERE code = 'data_architect';

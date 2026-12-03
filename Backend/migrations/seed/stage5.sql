
-- Seed Modul 5: OOP (Object-Oriented Programming) (9 sub-materi)
-- Sumber: MATERI PROMNET MODUL 5. Aman dijalankan ulang.
-- Butuh: migrasi 011 + seed/00_hapus_kurikulum_contoh.sql


-- Level 5 = Modul 5 (peta belajar: satu level satu modul)
INSERT INTO levels (number, title, description)
VALUES (5, $q$Modul 5: OOP (Object-Oriented Programming)$q$, $q$Membangun kode yang terstruktur dengan Class dan Object, __init__, self, method, serta konsep lanjutan inheritance, override, super(), dan enkapsulasi.$q$)
ON CONFLICT (number) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;

INSERT INTO stages (level_id, slug, title, description, position,
                    module_number, chapter_title, learning_objectives,
                    total_minutes, quiz_question_count, quiz_pass_min)
SELECT l.id, 'modul-5', $q$OOP (Object-Oriented Programming)$q$, $q$Membangun kode yang terstruktur dengan Class dan Object, __init__, self, method, serta konsep lanjutan inheritance, override, super(), dan enkapsulasi.$q$, 1,
       5, $q$Bab 5: OOP (Object-Oriented Programming)$q$, ARRAY[$q$Memahami konsep OOP dan bedanya dengan pemrograman prosedural.$q$, $q$Membuat class dan object.$q$, $q$Menggunakan __init__ untuk inisialisasi attribute.$q$, $q$Membuat method di dalam class.$q$, $q$Memahami self.$q$, $q$Memahami konsep pewarisan (inheritance).$q$, $q$Membuat class turunan dari class induk.$q$, $q$Meng-override method.$q$, $q$Menggunakan super().$q$, $q$Memahami enkapsulasi dasar (public, protected, private).$q$]::text[],
       90, 5, 3
FROM levels l WHERE l.number = 5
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
(1, $q$OOP$q$, $q$**OOP** (*Object-Oriented Programming*) mengorganisir kode berdasarkan **objek**. Objek punya data (*attribute*) dan perilaku (*method*).

Analogi: **class** = cetakan/cetak biru, **object** = barang jadi dari cetakan itu.
1. Class `Mobil` → cetakan
2. Object `mobil_budi`, `mobil_ani` → mobil nyata hasil cetakan

OOP membantu saat program makin besar: kode lebih terstruktur, mudah dipakai ulang, dan mudah dirawat.$q$),
(2, $q$Membuat Class & Object$q$, $q$```python
class NamaClass:
    # attribute & method
    pass
```
Object dibuat dengan memanggil class seperti fungsi:
```python
class Mobil:
    pass

mobil1 = Mobil()   # object pertama
mobil2 = Mobil()   # object kedua
```
`pass` berarti "tidak ada isi", dipakai saat class masih kosong.$q$),
(3, $q$__init__ dan Attribute$q$, $q$`__init__` adalah method khusus yang **otomatis dipanggil saat object dibuat**, untuk menginisialisasi attribute.
```python
class Mobil:
    def __init__(self, merk, warna):
        self.merk = merk
        self.warna = warna

mobil1 = Mobil("Toyota", "Merah")
print(mobil1.merk)    # Toyota
print(mobil1.warna)   # Merah
```

### Apa itu `self`?
- `self` merujuk ke object itu sendiri
- Wajib jadi parameter pertama di setiap method
- Dipakai untuk mengakses attribute & method dalam class

```python
mobil1 = Mobil("Toyota", "Merah")
mobil2 = Mobil("Honda", "Biru")
print(mobil1.merk)   # Toyota
print(mobil2.merk)   # Honda
```
Setiap object punya attribute sendiri-sendiri, meski dari class yang sama.$q$),
(4, $q$Method di dalam Class$q$, $q$**Method** adalah fungsi yang didefinisikan di dalam class dan bisa mengakses attribute lewat `self`.
```python
class Mobil:
    def __init__(self, merk, warna):
        self.merk = merk
        self.warna = warna

    def info(self):
        return f"Mobil {self.merk} berwarna {self.warna}"

    def cat_ulang(self, warna_baru):
        self.warna = warna_baru

mobil = Mobil("Toyota", "Merah")
print(mobil.info())        # Mobil Toyota berwarna Merah
mobil.cat_ulang("Hitam")
print(mobil.info())        # Mobil Toyota berwarna Hitam
```
> Fungsi berdiri sendiri (`def sapa()`), method milik class dan dipanggil lewat object (`mobil.info()`).$q$),
(5, $q$Attribute Class vs Attribute Instance$q$, $q$- **Attribute instance** → dibuat di `__init__` dengan `self.x`, milik masing-masing object
- **Attribute class** → dibuat langsung di dalam class, dibagi bersama semua object

```python
class Mahasiswa:
    kampus = "Universitas Python"   # attribute class

    def __init__(self, nama, nim):
        self.nama = nama            # attribute instance
        self.nim = nim

    def perkenalan(self):
        return f"Halo, saya {self.nama} (NIM {self.nim})"

mhs1 = Mahasiswa("Budi", "12345")
mhs2 = Mahasiswa("Ani", "67890")
print(mhs1.perkenalan())   # Halo, saya Budi (NIM 12345)
print(mhs2.perkenalan())   # Halo, saya Ani (NIM 67890)
print(mhs1.kampus)         # Universitas Python
```$q$),
(6, $q$Inheritance$q$, $q$**Inheritance** (pewarisan) memungkinkan class baru mewarisi attribute & method dari class yang sudah ada.
- **Parent class** (*superclass*) → yang mewariskan
- **Child class** (*subclass*) → yang mewarisi

```python
class Hewan:              # parent
    def __init__(self, nama):
        self.nama = nama

    def bersuara(self):
        return "..."

class Kucing(Hewan):      # child, mewarisi Hewan
    def bersuara(self):
        return "Meong"
```
`class Kucing(Hewan)` berarti Kucing mewarisi semua sifat Hewan.$q$),
(7, $q$Menggunakan Class Turunan$q$, $q$```python
class Hewan:
    def __init__(self, nama):
        self.nama = nama

    def info(self):
        return f"Hewan: {self.nama}"

class Kucing(Hewan):
    def bersuara(self):
        return "Meong"

k = Kucing("Kitty")
print(k.info())       # Hewan: Kitty  <- dari parent
print(k.bersuara())   # Meong         <- dari child
```
Child class otomatis punya semua method parent, plus method tambahannya sendiri.$q$),
(8, $q$Override & super()$q$, $q$**Override** = child class mendefinisikan ulang method yang sama dengan parent.
```python
class Hewan:
    def bersuara(self):
        return "Suara hewan"

class Kucing(Hewan):
    def bersuara(self):   # override
        return "Meong"

class Anjing(Hewan):
    def bersuara(self):   # override
        return "Guk guk"

print(Kucing().bersuara())   # Meong
print(Anjing().bersuara())   # Guk guk
```

`super()` memanggil method milik parent, biasanya di `__init__` agar attribute parent tetap diinisialisasi:
```python
class Hewan:
    def __init__(self, nama):
        self.nama = nama

class Kucing(Hewan):
    def __init__(self, nama, warna):
        super().__init__(nama)   # panggil __init__ parent
        self.warna = warna

k = Kucing("Kitty", "Putih")
print(k.nama)    # Kitty
print(k.warna)   # Putih
```
> Tanpa `super().__init__(nama)`, attribute `nama` tidak akan diinisialisasi.$q$),
(9, $q$Enkapsulasi Dasar$q$, $q$**Enkapsulasi** menyembunyikan detail internal object dan hanya mengekspos yang perlu. Di Python dilakukan lewat konvensi penamaan:

| Awalan | Akses | Keterangan |
|---|---|---|
| `nama` | Public | Bisa diakses dari mana saja |
| `_nama` | Protected | Konvensi: untuk internal class/subclass |
| `__nama` | Private | Nama di-*mangle* jadi `_Class__nama` |

```python
class Rekening:
    def __init__(self, saldo):
        self.__saldo = saldo   # private

    def cek_saldo(self):
        return self.__saldo

    def setor(self, jumlah):
        if jumlah > 0:
            self.__saldo += jumlah

r = Rekening(100000)
print(r.cek_saldo())   # 100000
r.setor(50000)
print(r.cek_saldo())   # 150000
# print(r.__saldo)  -> ERROR (private)
```
> Python tidak benar-benar mengunci akses seperti Java; ini konvensi untuk menandai mana yang boleh diakses dari luar.

### Contoh lengkap
```python
class Kendaraan:
    def __init__(self, merk):
        self.merk = merk

    def info(self):
        return f"Kendaraan: {self.merk}"

class Mobil(Kendaraan):
    def __init__(self, merk, pintu):
        super().__init__(merk)
        self.pintu = pintu

    def info(self):
        return f"Mobil {self.merk}, {self.pintu} pintu"

class Motor(Kendaraan):
    def info(self):
        return f"Motor {self.merk}"

print(Mobil("Toyota", 4).info())            # Mobil Toyota, 4 pintu
print(Motor("Honda").info())                # Motor Honda
print(isinstance(Mobil("A", 2), Kendaraan)) # True
```$q$)
) AS v(pos, title, content)
CROSS JOIN stages s
WHERE s.slug = 'modul-5'
ON CONFLICT (stage_id, position) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content;

DELETE FROM module_sections
WHERE stage_id = (SELECT id FROM stages WHERE slug = 'modul-5') AND position > 9;

-- Badge modul
UPDATE badges SET stage_id = (SELECT id FROM stages WHERE slug = 'modul-5')
WHERE code = 'oop_sorcerer';

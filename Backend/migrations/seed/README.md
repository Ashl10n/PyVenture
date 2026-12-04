# Seed konten PyVenture

Isi dari dokumen di folder `Modul Dasar/` (materi, latihan test case, kuis, kompetisi).
Jalankan lewat Supabase SQL Editor **setelah** migrasi `000`–`017`, dengan urutan:

| Urutan | File | Isi |
|---|---|---|
| 1 | `00_hapus_kurikulum_contoh.sql` | Hapus kurikulum contoh lama (stage `halo-python` dkk + 11 latihan contoh). **Sekali saja.** |
| 2 | `stage1.sql` … `stage6.sql` | Modul 1–6: level, stage (`modul-1` … `modul-6`), tujuan pembelajaran, sub-materi (Markdown), tautan badge modul |
| 3 | `learning1.sql` … `learning6.sql` | 6 tantangan per modul + test case (`modul-N-tantangan-1` … `-6`) |
| 4 | `quiz1.sql` … `quiz6.sql` | 5 soal kuis pilihan ganda per modul + pilihan A–D |
| 4b | `quiz_variasi.sql` | Per modul 2 soal **checkbox** (pilih semua yang benar) + 2 soal **drag & drop** (susun urutan). Butuh migrasi `017`. Tiap percobaan kuis memuat 1 soal dari masing-masing jenis ini. |
| 5 | `hints.sql` | 2–3 hint bertahap untuk tiap tantangan Modul 1–6 (butuh `learning1–6.sql`) |
| 6 | `competition1.sql` | Kompetisi *Python Starter Challenge: Code Your Logic* + 5 soal (`psc-soal-1` … `-5`) + hadiah XP juara 1–3 (150/100/50) |
| 7 (opsional, **jangan di produksi**) | `competition2_uji.sql` | **Data uji** fitur kompetisi (butuh migrasi `013`): 3 kompetisi `[UJI]` berjalan / dibekukan (private, kode `PRVBEKU7`) / selesai, 1 soal uji, 4 akun bot. Dijalankan ulang = waktu & submission diatur ulang. Cara menghapus ada di akhir file. |

`learningN.sql` dan `quizN.sql` butuh `stageN.sql` sudah dijalankan. Selain file `00`, semua file aman
dijalankan ulang: konten diperbarui, sedangkan progres, catatan, dan riwayat user tetap tersimpan.

> **Sudah pernah seed sebelum mode fungsi?** Cukup jalankan `012_function_mode.sql`, lalu
> `learning2.sql` … `learning6.sql` dan `competition1.sql` lagi. Progres user tetap aman (slug tidak berubah).

## Mode penilaian
- **Modul 1**: dinilai dari output `print()` (materinya memang `print()` dan `input()`). `match_mode = 'exact'`.
- **Modul 2–6 dan kompetisi**: **mode fungsi** (`match_mode = 'function'`). User menulis fungsi/class;
  backend memanggilnya dengan ekspresi di `test_cases.input` (mis. `ganjil_genap(4)`) dan mencocokkan
  **nilai return**-nya dengan `expected_output` (bentuk kanonik, mis. `'genap'`, `[1, 2, 3]`, `{1, 2}`).
  `print()` tetap boleh untuk debugging, tapi tidak dinilai. Nilai yang diharapkan tidak pernah dikirim ke
  proses user, dan test tersembunyi memakai argumen lain, jadi jawaban yang dihafal (hardcode) gagal.
- Bentuk kanonik: dict/set diurutkan, float dibulatkan 6 desimal, `5.0` dianggap sama dengan `5`
  (lihat `canonical()` di `internal/learning/sandbox_boot.py`). Tulis `expected_output` dengan menjalankan
  kunci jawaban, jangan diketik manual.

## Ringkasan nilai
- Per modul: 3 Easy × 10 + 2 Medium × 30 + 1 Hard × 50 = **140 poin**, kuis 5 × 2 = **10 poin**.
- Total 6 modul: **900 poin / EXP**.
- Kompetisi: 800 + 900 + 1.000 + 1.100 + 1.200 = **5.000 pts** (poin kompetisi, bukan XP), durasi 24 jam sejak seed pertama dijalankan.
  Hadiah XP juara 1–3: 150 / 100 / 50, masuk ke EXP dan leaderboard global saat kompetisi selesai.

## Cara dinilai
- `test_cases.match_mode = 'regex'` dipakai di `modul-4-tantangan-6` (baris tahun berjalan berubah tiap tahun).
- `exercises.required_patterns` / `forbidden_patterns` (aturan "Wajib menggunakan ..." / "Tidak boleh ...")
  dicek backend sebelum kode dijalankan. Lihat `internal/learning/rules.go`.

## Penyesuaian dari dokumen asli
- **Modul 2 Tantangan 1:** output memakai huruf kecil `genap` / `ganjil`, sesuai instruksi dan kunci jawaban (contoh output di dokumen tertulis `Ganjil`).
- **Modul 4 Tantangan 1:** kunci jawaban memanggil `sapa(nama)`, bukan `sapa("Budi")`, agar test case input `Andi` lolos.
- **Modul 4 Tantangan 4:** test "kota kosong" memakai input dengan baris ketiga kosong (`Andi\n25\n\n`). Tanpa baris kosong itu, `input()` ketiga gagal dengan `EOFError`.
- **Modul 6 Tantangan 1:** kunci jawaban memakai `input()` tanpa teks prompt, karena teks prompt ikut tercetak ke output dan membuat test case gagal.
- **Kompetisi Soal 1:** batasan memakai `1 ≤ N`, karena soal menyebut bilangan bulat positif (dokumen menulis `-1 ≤ N`).
- **Kompetisi Soal 3:** contoh memakai `katak`, karena kata terdiri dari huruf kecil (dokumen menulis `Katak`, yang bukan palindrome jika huruf besar/kecil dibedakan).
- **Kompetisi Soal 5:** K boleh lebih besar dari N (sampai 1.000), jadi geseran dihitung `K % N`.

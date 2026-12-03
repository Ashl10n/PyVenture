
-- Hapus kurikulum CONTOH dari 002/007/009 (stage halo-python dkk + 11 latihan contoh)
-- supaya peta hanya berisi Modul 1-6. Jalankan SEKALI sebelum stage1.sql.
-- Perhatian: submission/progres user pada latihan contoh ikut terhapus (ON DELETE CASCADE).


DELETE FROM exercises WHERE slug IN (
  'salam', 'jumlah-dua-angka', 'genap-ganjil', 'fizzbuzz',
  'luas-persegi-panjang', 'nilai-huruf', 'deret-jumlah', 'angka-terbesar',
  'urut-naik', 'kata-terpanjang', 'kata-unik'
);

DELETE FROM stages WHERE slug IN (
  'halo-python', 'operasi-dasar', 'percabangan', 'perulangan',
  'list-dan-fungsi', 'studi-kasus-teks'
);

-- Level contoh yang sudah tidak punya stage (level 1-6 akan diisi ulang oleh stage1-6.sql).
DELETE FROM levels l WHERE NOT EXISTS (SELECT 1 FROM stages s WHERE s.level_id = l.id);

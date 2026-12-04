-- 019: Edit & hapus kompetisi. Aman dijalankan ulang.
--
-- Kompetisi yang sudah punya submission tidak dihapus permanen, tetapi DIBATALKAN
-- (cancelled_at terisi): riwayat tetap ada, submission tidak diterima lagi, dan
-- hadiah XP tidak dibagikan. Kompetisi tanpa submission dihapus permanen (CASCADE).

ALTER TABLE competitions ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS updated_at   TIMESTAMPTZ NOT NULL DEFAULT now();

-- 017: Variasi jenis soal kuis (aman dijalankan ulang).
--   single   : pilihan ganda, satu jawaban benar (radio)          -> perilaku lama
--   multiple : pilih SEMUA jawaban benar (checkbox), benar jika himpunan pilihan persis sama
--   order    : susun urutan (drag & drop), benar jika urutan persis sama dengan quiz_options.sort_order
-- Setiap percobaan kuis dijamin memuat minimal satu soal tiap jenis non-single yang ada di bank soal.

ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'single';
ALTER TABLE quiz_questions DROP CONSTRAINT IF EXISTS quiz_questions_kind_check;
ALTER TABLE quiz_questions ADD CONSTRAINT quiz_questions_kind_check CHECK (kind IN ('single', 'multiple', 'order'));

-- Urutan benar (1, 2, 3, ...) untuk soal 'order'; NULL untuk jenis lain.
ALTER TABLE quiz_options ADD COLUMN IF NOT EXISTS sort_order INT;

-- Soal susun urutan / checkbox boleh punya sampai 6 pilihan.
ALTER TABLE quiz_options DROP CONSTRAINT IF EXISTS quiz_options_label_check;
ALTER TABLE quiz_options ADD CONSTRAINT quiz_options_label_check CHECK (label IN ('A', 'B', 'C', 'D', 'E', 'F'));

-- Soal 'multiple' punya lebih dari satu jawaban benar.
DROP INDEX IF EXISTS uq_quiz_options_one_correct;

-- Jawaban lengkap: pilihan (multiple) atau urutan (order). option_id tetap diisi pilihan pertama.
ALTER TABLE quiz_attempt_answers ADD COLUMN IF NOT EXISTS option_ids INT[];

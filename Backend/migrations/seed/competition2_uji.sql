-- Seed Kompetisi UJI (testing fitur kompetisi): kode undangan, freeze leaderboard, hadiah XP.
-- Butuh migrasi 011, 012, 013 dan seed competition1.sql (soal psc-soal-1 & psc-soal-2).
--
-- Menjalankan ulang = MENGATUR ULANG semuanya (waktu dihitung lagi dari sekarang, submission bot
-- diganti baru), jadi aman dipakai berkali-kali untuk testing. Hapus semua data uji: lihat bagian paling bawah.
--
-- Isi:
--   1. uji-sprint-logika  PUBLIK, sedang berjalan (3 jam, freeze 60 menit terakhir).  Kode: PYVSPRNT
--      -> uji ikut kompetisi, submit, papan "Live" ter-update otomatis.
--   2. uji-mode-beku      PRIVATE, sedang DIBEKUKAN (berakhir 30 menit lagi).          Kode: PRVBEKU7
--      -> tidak tampil di Arena; masuk lewat /kompetisi/gabung/PRVBEKU7.
--         Saat beku: bot_andi #1 (1.700), bot_budi #2 (800), bot_citra 0 poin.
--         Setelah selesai (hasil asli): bot_citra naik ke #2 karena submit-nya terjadi di masa freeze.
--   3. uji-hasil-akhir    PUBLIK, sudah SELESAI.                                       Kode: PYVFINAL
--      -> papan "Hasil Akhir"; hadiah XP otomatis diberikan saat halaman/leaderboard dibuka:
--         bot_budi #1 +500 XP, bot_andi #2 +300 XP, bot_citra #3 +150 XP (bot_dewi 0 poin, tanpa hadiah).
--
-- Peserta bot (bot_andi, bot_budi, bot_citra, bot_dewi) TIDAK bisa login (password tidak valid).
-- Catatan: bot ikut muncul di leaderboard global, dan XP hadiah kompetisi 3 masuk ke XP mereka.


-- ---------------------------------------------------------------------
-- 1. Akun bot (peserta dummy)
-- ---------------------------------------------------------------------
INSERT INTO profiles (username, email, password_hash, email_verified_at)
VALUES ('bot_andi',  'bot_andi@pyventure.test',  '!akun-bot-tidak-bisa-login', now()),
       ('bot_budi',  'bot_budi@pyventure.test',  '!akun-bot-tidak-bisa-login', now()),
       ('bot_citra', 'bot_citra@pyventure.test', '!akun-bot-tidak-bisa-login', now()),
       ('bot_dewi',  'bot_dewi@pyventure.test',  '!akun-bot-tidak-bisa-login', now())
ON CONFLICT (username) DO NOTHING;


-- ---------------------------------------------------------------------
-- 2. Soal uji buatan sendiri (mode fungsi). created_by NULL -> ikut bank soal sebagai "Kompetisi".
-- ---------------------------------------------------------------------
INSERT INTO exercises (slug, title, description, difficulty, order_index,
                       input_format, output_format, solution_code, starter_code, xp, stage_id, is_public)
VALUES ('uji-hitung-vokal', $q$Hitung Huruf Vokal$q$,
        $q$Buatlah fungsi hitung_vokal(kata) yang me-return banyaknya huruf vokal (a, i, u, e, o) di dalam kata. Kata hanya berisi huruf kecil.$q$,
        'beginner', 0,
        $q$Parameter kata: string huruf kecil (boleh kosong).$q$,
        $q$Return jumlah huruf vokal (int).$q$,
        $q$def hitung_vokal(kata):
    return sum(1 for c in kata if c in "aiueo")
$q$,
        $q$def hitung_vokal(kata):
    # Tulis kode kamu di sini
    pass
$q$, 0, NULL, false)
ON CONFLICT (slug) DO UPDATE SET
    title = EXCLUDED.title, description = EXCLUDED.description, difficulty = EXCLUDED.difficulty,
    input_format = EXCLUDED.input_format, output_format = EXCLUDED.output_format,
    solution_code = EXCLUDED.solution_code, starter_code = EXCLUDED.starter_code, is_public = false;

DELETE FROM test_cases WHERE exercise_id = (SELECT id FROM exercises WHERE slug = 'uji-hitung-vokal');
INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, 'function'
FROM (VALUES
(1, $q$hitung_vokal("python")$q$,    '1', false, 'Sample 1'),
(2, $q$hitung_vokal("aku")$q$,       '2', false, 'Sample 2'),
(3, $q$hitung_vokal("")$q$,          '0', true,  'Hidden 1'),
(4, $q$hitung_vokal("pyventure")$q$, '3', true,  'Hidden 2'),
(5, $q$hitung_vokal("edukasi")$q$,   '4', true,  'Hidden 3'),
(6, $q$hitung_vokal("rhythm")$q$,    '0', true,  'Hidden 4')
) AS v(pos, input, expected, hidden, descr)
CROSS JOIN exercises e WHERE e.slug = 'uji-hitung-vokal';


-- ---------------------------------------------------------------------
-- 3. Kompetisi uji (waktu relatif terhadap SEKARANG; dijalankan ulang = diatur ulang)
-- ---------------------------------------------------------------------
INSERT INTO competitions (slug, title, subtitle, description, created_as, access, python_version,
                          rules, scoring_rules, reward_note, invite_code, freeze_minutes, starts_at, ends_at)
VALUES
('uji-sprint-logika', $q$[UJI] Sprint Logika$q$, $q$Kompetisi uji: sedang berjalan, papan peringkat live.$q$,
 $q$Kompetisi untuk menguji alur ikut kompetisi, submit, dan papan peringkat yang ter-update otomatis.$q$,
 'pyVenture', 'public', '3.12',
 ARRAY[$q$Gunakan Python 3.$q$, $q$Setiap soal dikerjakan dengan membuat fungsi; dinilai dari nilai return.$q$]::text[],
 ARRAY[$q$Jawaban benar mendapat seluruh poin soal; jawaban salah 0 poin.$q$, $q$Setiap soal hanya dinilai sekali (submit benar pertama).$q$, $q$Peringkat: poin tertinggi di atas; bila sama, yang menyelesaikan lebih cepat di atas.$q$, $q$Papan peringkat dibekukan 60 menit terakhir; hasil akhir yang asli diumumkan setelah kompetisi selesai.$q$]::text[],
 'Juara 1: 500 XP', 'PYVSPRNT', 60, now() - interval '20 minutes', now() + interval '160 minutes'),

('uji-mode-beku', $q$[UJI] Mode Beku$q$, $q$Kompetisi uji private: papan peringkat sedang dibekukan.$q$,
 $q$Masuk lewat kode undangan PRVBEKU7. Papan peringkat dibekukan; hasil asli tampil setelah kompetisi selesai.$q$,
 'pyVenture', 'private', '3.12',
 ARRAY[$q$Gunakan Python 3.$q$]::text[],
 ARRAY[$q$Jawaban benar mendapat seluruh poin soal; jawaban salah 0 poin.$q$, $q$Papan peringkat dibekukan 60 menit terakhir; hasil akhir yang asli diumumkan setelah kompetisi selesai.$q$]::text[],
 'Juara 1: 400 XP', 'PRVBEKU7', 60, now() - interval '90 minutes', now() + interval '30 minutes'),

('uji-hasil-akhir', $q$[UJI] Hasil Akhir$q$, $q$Kompetisi uji yang sudah selesai: hasil akhir + hadiah XP.$q$,
 $q$Kompetisi untuk menguji tampilan hasil akhir dan pemberian XP hadiah per peringkat.$q$,
 'pyVenture', 'public', '3.12',
 ARRAY[$q$Gunakan Python 3.$q$]::text[],
 ARRAY[$q$Jawaban benar mendapat seluruh poin soal; jawaban salah 0 poin.$q$]::text[],
 'Juara 1: 500 XP', 'PYVFINAL', 60, now() - interval '4 hours', now() - interval '1 hour')
ON CONFLICT (slug) DO UPDATE SET
    title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description,
    created_as = EXCLUDED.created_as, access = EXCLUDED.access, python_version = EXCLUDED.python_version,
    rules = EXCLUDED.rules, scoring_rules = EXCLUDED.scoring_rules, reward_note = EXCLUDED.reward_note,
    invite_code = EXCLUDED.invite_code, freeze_minutes = EXCLUDED.freeze_minutes,
    starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at;

-- Mulai bersih: hapus submission, hadiah, peserta, soal & hadiah lama dari kompetisi uji.
DELETE FROM competition_submissions WHERE problem_id IN (
    SELECT p.id FROM competition_problems p JOIN competitions c ON c.id = p.competition_id
    WHERE c.slug IN ('uji-sprint-logika', 'uji-mode-beku', 'uji-hasil-akhir'));
DELETE FROM competition_prize_awards WHERE competition_id IN (
    SELECT id FROM competitions WHERE slug IN ('uji-sprint-logika', 'uji-mode-beku', 'uji-hasil-akhir'));
DELETE FROM competition_participants WHERE competition_id IN (
    SELECT id FROM competitions WHERE slug IN ('uji-sprint-logika', 'uji-mode-beku', 'uji-hasil-akhir'));
DELETE FROM competition_problems WHERE competition_id IN (
    SELECT id FROM competitions WHERE slug IN ('uji-sprint-logika', 'uji-mode-beku', 'uji-hasil-akhir'));
DELETE FROM competition_prizes WHERE competition_id IN (
    SELECT id FROM competitions WHERE slug IN ('uji-sprint-logika', 'uji-mode-beku', 'uji-hasil-akhir'));

-- Soal per kompetisi
INSERT INTO competition_problems (competition_id, exercise_id, label, points, position)
SELECT c.id, e.id, v.label, v.points, v.pos
FROM (VALUES
('uji-sprint-logika', 'psc-soal-1',       '1', 800, 1),
('uji-sprint-logika', 'psc-soal-2',       '2', 900, 2),
('uji-sprint-logika', 'uji-hitung-vokal', '3', 600, 3),
('uji-mode-beku',     'psc-soal-1',       '1', 800, 1),
('uji-mode-beku',     'psc-soal-2',       '2', 900, 2),
('uji-hasil-akhir',   'psc-soal-1',       '1', 800, 1),
('uji-hasil-akhir',   'psc-soal-2',       '2', 900, 2),
('uji-hasil-akhir',   'uji-hitung-vokal', '3', 600, 3)
) AS v(comp, ex, label, points, pos)
JOIN competitions c ON c.slug = v.comp
JOIN exercises e ON e.slug = v.ex;

-- Hadiah per peringkat (XP terus berkurang)
INSERT INTO competition_prizes (competition_id, rank_from, rank_to, reward, xp)
SELECT c.id, v.rank, v.rank, v.note, v.xp
FROM (VALUES
('uji-sprint-logika', 1, 500, 'Sertifikat'),
('uji-sprint-logika', 2, 300, ''),
('uji-sprint-logika', 3, 150, ''),
('uji-mode-beku',     1, 400, ''),
('uji-mode-beku',     2, 200, ''),
('uji-hasil-akhir',   1, 500, 'Sertifikat'),
('uji-hasil-akhir',   2, 300, ''),
('uji-hasil-akhir',   3, 150, '')
) AS v(comp, rank, xp, note)
JOIN competitions c ON c.slug = v.comp;

-- Peserta bot
INSERT INTO competition_participants (competition_id, profile_id, joined_at)
SELECT c.id, p.id, c.starts_at
FROM (VALUES
('uji-sprint-logika', 'bot_andi'), ('uji-sprint-logika', 'bot_budi'),
('uji-sprint-logika', 'bot_citra'), ('uji-sprint-logika', 'bot_dewi'),
('uji-mode-beku', 'bot_andi'), ('uji-mode-beku', 'bot_budi'), ('uji-mode-beku', 'bot_citra'),
('uji-hasil-akhir', 'bot_andi'), ('uji-hasil-akhir', 'bot_budi'),
('uji-hasil-akhir', 'bot_citra'), ('uji-hasil-akhir', 'bot_dewi')
) AS v(comp, username)
JOIN competitions c ON c.slug = v.comp
JOIN profiles p ON p.username = v.username;

-- Submission bot. "menit" = menit sebelum SEKARANG (bukan kode asli; hanya untuk mengisi papan).
INSERT INTO competition_submissions (problem_id, profile_id, code, status, passed, total, created_at)
SELECT cp.id, p.id, '# submission bot (seed uji)', v.status, v.passed, v.total, now() - make_interval(mins => v.menit)
FROM (VALUES
-- Sprint Logika (berjalan): papan live
('uji-sprint-logika', '1', 'bot_andi',  'accepted',     8, 8, 15),
('uji-sprint-logika', '2', 'bot_andi',  'wrong_answer', 5, 8, 12),
('uji-sprint-logika', '1', 'bot_budi',  'accepted',     8, 8, 10),
('uji-sprint-logika', '3', 'bot_budi',  'accepted',     6, 6,  5),
('uji-sprint-logika', '3', 'bot_citra', 'accepted',     6, 6,  8),
('uji-sprint-logika', '1', 'bot_dewi',  'runtime_error', 0, 8, 6),
-- Mode Beku (freeze mulai 30 menit lalu): submit bot_citra terjadi SETELAH freeze
('uji-mode-beku', '1', 'bot_andi',  'accepted',     8, 8, 70),
('uji-mode-beku', '2', 'bot_andi',  'accepted',     8, 8, 50),
('uji-mode-beku', '1', 'bot_budi',  'accepted',     8, 8, 40),
('uji-mode-beku', '1', 'bot_citra', 'accepted',     8, 8, 20),
('uji-mode-beku', '2', 'bot_citra', 'accepted',     8, 8, 10),
-- Hasil Akhir (selesai 1 jam lalu)
('uji-hasil-akhir', '1', 'bot_budi',  'accepted',     8, 8, 220),
('uji-hasil-akhir', '2', 'bot_budi',  'accepted',     8, 8, 200),
('uji-hasil-akhir', '3', 'bot_budi',  'accepted',     6, 6, 180),
('uji-hasil-akhir', '1', 'bot_andi',  'accepted',     8, 8, 210),
('uji-hasil-akhir', '2', 'bot_andi',  'accepted',     8, 8, 150),
('uji-hasil-akhir', '1', 'bot_citra', 'accepted',     8, 8, 190),
('uji-hasil-akhir', '2', 'bot_dewi',  'wrong_answer', 3, 8, 170)
) AS v(comp, label, username, status, passed, total, menit)
JOIN competitions c ON c.slug = v.comp
JOIN competition_problems cp ON cp.competition_id = c.id AND cp.label = v.label
JOIN profiles p ON p.username = v.username;


-- ---------------------------------------------------------------------
-- HAPUS SEMUA DATA UJI (jalankan manual bila sudah selesai testing):
--
-- DELETE FROM competitions WHERE slug IN ('uji-sprint-logika', 'uji-mode-beku', 'uji-hasil-akhir');
-- DELETE FROM test_cases   WHERE exercise_id = (SELECT id FROM exercises WHERE slug = 'uji-hitung-vokal');
-- DELETE FROM exercises    WHERE slug = 'uji-hitung-vokal';
-- DELETE FROM profiles     WHERE username IN ('bot_andi', 'bot_budi', 'bot_citra', 'bot_dewi');
-- ---------------------------------------------------------------------

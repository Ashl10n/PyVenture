-- =====================================================================
-- 011: Modul, Latihan Soal (Coding Challenge), Kuis, Badge, Kompetisi
-- Sesuai dokumen: SISTEM BADGE DAN NILAI, LATIHAN TEST CASE MODUL 1-6,
-- MATERI PROMNET MODUL 1-6, KOMPETISI PROMNET PYVENTURE.
--
-- Prinsip: hanya MENAMBAH (ADD COLUMN / CREATE TABLE IF NOT EXISTS),
-- tidak mengubah/menghapus kolom lama, jadi kode Go yang sudah ada tetap jalan.
-- Aman dijalankan ulang. Jalankan setelah 000-010.
--
-- Pemetaan istilah:
--   Modul (Modul 1..6 / Bab)  -> tabel stages   (1 stage = 1 modul)
--   Sub-materi                -> tabel module_sections (sudah ada)
--   Latihan soal / Tantangan  -> tabel exercises + test_cases (sudah ada)
--   Kuis                      -> tabel baru quiz_*
--   Kompetisi                 -> tabel competitions + competition_* (dari postponed/004, dilengkapi)
-- =====================================================================


-- =====================================================================
-- 1. MODUL
-- =====================================================================
ALTER TABLE stages ADD COLUMN IF NOT EXISTS module_number       INT;          -- 1..6
ALTER TABLE stages ADD COLUMN IF NOT EXISTS chapter_title       TEXT NOT NULL DEFAULT '';  -- "Bab 1: Python Dasar"
ALTER TABLE stages ADD COLUMN IF NOT EXISTS learning_objectives TEXT[] NOT NULL DEFAULT '{}'; -- daftar "Tujuan Pembelajaran"
ALTER TABLE stages ADD COLUMN IF NOT EXISTS total_minutes       INT  NOT NULL DEFAULT 90;  -- "Total Waktu: 90 Menit"
ALTER TABLE stages ADD COLUMN IF NOT EXISTS quiz_question_count INT  NOT NULL DEFAULT 5;   -- soal kuis per percobaan
ALTER TABLE stages ADD COLUMN IF NOT EXISTS quiz_pass_min       INT  NOT NULL DEFAULT 3;   -- minimal benar agar lulus

CREATE UNIQUE INDEX IF NOT EXISTS uq_stages_module_number
    ON stages (module_number) WHERE module_number IS NOT NULL;


-- =====================================================================
-- 2. LATIHAN SOAL (Coding Challenge / Quest)
--    6 per modul: 3 Easy (10 poin), 2 Medium (30), 1 Hard (50).
--    Kolom lama `difficulty` tetap dipakai: beginner=Easy, intermediate=Medium, advanced=Hard.
--    Kolom lama `xp` = poin maksimal soal (Poin = EXP).
-- =====================================================================
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS story             TEXT NOT NULL DEFAULT '';  -- "Deskripsi Tantangan" (cerita)
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS estimated_minutes INT  NOT NULL DEFAULT 5;   -- "Estimasi Waktu"
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS solution_code     TEXT NOT NULL DEFAULT '';  -- kunci jawaban (ditampilkan di pembahasan setelah gagal)
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS feedback_correct  TEXT NOT NULL DEFAULT '';  -- "Feedback Benar"
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS feedback_wrong    TEXT NOT NULL DEFAULT '';  -- "Alasan" di "Feedback Salah"
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS penalty_percent   INT  NOT NULL DEFAULT 30
    CHECK (penalty_percent BETWEEN 0 AND 100);                                               -- gagal >= 1x -> poin dikurangi 30% (flat)
-- Aturan "Wajib menggunakan ..." / "Tidak boleh ..." dari hidden test case,
-- dicek dari kode (bukan dari output). Contoh: {'for','range('} / {'print("5")'}
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS required_patterns  TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS forbidden_patterns TEXT[] NOT NULL DEFAULT '{}';

-- Keterangan tiap test case, mis. "Output baris 1 = apel".
ALTER TABLE test_cases ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
-- exact = sama persis (spasi di ujung baris diabaikan); regex = output berubah-ubah (mis. tahun berjalan).
ALTER TABLE test_cases ADD COLUMN IF NOT EXISTS match_mode TEXT NOT NULL DEFAULT 'exact'
    CHECK (match_mode IN ('exact', 'regex'));

-- rule_violation = kode melanggar aturan "Wajib menggunakan ..." / "Tidak boleh ..." (dihitung WA).
ALTER TABLE submissions DROP CONSTRAINT IF EXISTS submissions_status_check;
ALTER TABLE submissions ADD CONSTRAINT submissions_status_check
    CHECK (status IN ('accepted', 'wrong_answer', 'runtime_error', 'timeout', 'rule_violation'));

-- Progres user per soal: dasar penalti -30%, badge Speedrunner & Flawless Victory,
-- dan hitungan Wrong Answer (WA) untuk badge Perfectionist.
CREATE TABLE IF NOT EXISTS exercise_progress (
    profile_id        UUID NOT NULL REFERENCES profiles(id)  ON DELETE CASCADE,
    exercise_id       INT  NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    first_shown_at    TIMESTAMPTZ NOT NULL DEFAULT now(),   -- timer Speedrunner mulai (tidak reset saat buka ulang)
    first_submit_at   TIMESTAMPTZ,                          -- timer Speedrunner berhenti
    first_submit_ok   BOOLEAN,                              -- submit pertama langsung benar?
    wrong_count       INT  NOT NULL DEFAULT 0,              -- jumlah WA (submit gagal, termasuk syntax error)
    solution_viewed   BOOLEAN NOT NULL DEFAULT false,       -- sudah buka pembahasan + jawaban
    solved_at         TIMESTAMPTZ,                          -- status Success
    points_awarded    INT  NOT NULL DEFAULT 0,              -- 100% atau floor(70%) dari xp
    PRIMARY KEY (profile_id, exercise_id)
);
CREATE INDEX IF NOT EXISTS idx_exercise_progress_solved ON exercise_progress (profile_id, solved_at);


-- =====================================================================
-- 3. KUIS
--    Bank soal per modul; tiap percobaan mengambil 5 soal acak.
--    Lulus jika benar >= 3. Poin dari percobaan TERAKHIR yang lulus (2 poin/soal).
--    Kuis harus lulus dulu sebelum coding challenge modul terbuka.
-- =====================================================================
CREATE TABLE IF NOT EXISTS quiz_questions (
    id           SERIAL PRIMARY KEY,
    stage_id     INT  NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    position     INT  NOT NULL,                       -- urutan di bank soal
    question     TEXT NOT NULL,                       -- teks pertanyaan
    code_snippet TEXT NOT NULL DEFAULT '',            -- potongan kode (boleh kosong)
    explanation  TEXT NOT NULL DEFAULT '',            -- pembahasan setelah dijawab
    points       INT  NOT NULL DEFAULT 2 CHECK (points >= 0),
    is_active    BOOLEAN NOT NULL DEFAULT true,
    UNIQUE (stage_id, position)
);

CREATE TABLE IF NOT EXISTS quiz_options (
    id          SERIAL PRIMARY KEY,
    question_id INT  NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
    label       CHAR(1) NOT NULL CHECK (label IN ('A', 'B', 'C', 'D')),
    content     TEXT NOT NULL,
    is_correct  BOOLEAN NOT NULL DEFAULT false,
    UNIQUE (question_id, label)
);
-- Tepat satu jawaban benar per soal (maksimal satu dijaga index ini).
CREATE UNIQUE INDEX IF NOT EXISTS uq_quiz_options_one_correct
    ON quiz_options (question_id) WHERE is_correct;

CREATE TABLE IF NOT EXISTS quiz_attempts (
    id            BIGSERIAL PRIMARY KEY,
    profile_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    stage_id      INT  NOT NULL REFERENCES stages(id)   ON DELETE CASCADE,
    started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at   TIMESTAMPTZ,                          -- NULL = sedang dikerjakan
    correct_count INT NOT NULL DEFAULT 0,
    score         INT NOT NULL DEFAULT 0,               -- correct_count x points
    passed        BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_stage ON quiz_attempts (profile_id, stage_id, finished_at);
-- Paling banyak satu percobaan yang sedang berjalan per user per modul.
CREATE UNIQUE INDEX IF NOT EXISTS uq_quiz_attempts_open
    ON quiz_attempts (profile_id, stage_id) WHERE finished_at IS NULL;

-- Soal yang diundi untuk satu percobaan + jawaban user.
-- Jawaban salah dihitung sebagai WA (tidak terhapus walau retry).
CREATE TABLE IF NOT EXISTS quiz_attempt_answers (
    attempt_id  BIGINT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id INT    NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
    position    INT    NOT NULL,                        -- urutan tampil (1..5)
    option_id   INT    REFERENCES quiz_options(id) ON DELETE SET NULL, -- NULL = belum dijawab
    is_correct  BOOLEAN,
    answered_at TIMESTAMPTZ,
    PRIMARY KEY (attempt_id, question_id),
    UNIQUE (attempt_id, position)
);


-- =====================================================================
-- 4. BADGE (11 badge) - dibutuhkan untuk penyelesaian modul & tie-breaker leaderboard
-- =====================================================================
CREATE TABLE IF NOT EXISTS badges (
    id          SERIAL PRIMARY KEY,
    code        TEXT NOT NULL UNIQUE,                  -- 'python_pioneer', 'speedrunner', ...
    name        TEXT NOT NULL,                         -- 'Python Pioneer'
    category    TEXT NOT NULL CHECK (category IN ('module', 'achievement', 'endgame')),
    description TEXT NOT NULL DEFAULT '',              -- syarat
    stage_id    INT  REFERENCES stages(id) ON DELETE SET NULL, -- hanya untuk badge modul
    position    INT  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_badges (
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    badge_id   INT  NOT NULL REFERENCES badges(id)   ON DELETE CASCADE,
    earned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (profile_id, badge_id)
);

INSERT INTO badges (code, name, category, description, position) VALUES
('python_pioneer',    'Python Pioneer',    'module',      'Lulus kuis + 6/6 tantangan Modul 1', 1),
('logic_master',      'Logic Master',      'module',      'Lulus kuis + 6/6 tantangan Modul 2', 2),
('data_architect',    'Data Architect',    'module',      'Lulus kuis + 6/6 tantangan Modul 3', 3),
('function_wizard',   'Function Wizard',   'module',      'Lulus kuis + 6/6 tantangan Modul 4', 4),
('oop_sorcerer',      'OOP Sorcerer',      'module',      'Lulus kuis + 6/6 tantangan Modul 5', 5),
('grandmaster_coder', 'Grandmaster Coder', 'module',      'Lulus kuis + 6/6 tantangan Modul 6', 6),
('speedrunner',       'Speedrunner',       'achievement', 'Submit pertama tantangan Easy benar dalam < 3 menit', 7),
('flawless_victory',  'Flawless Victory',  'achievement', 'Submit pertama tantangan Hard langsung benar', 8),
('perfectionist',     'Perfectionist',     'achievement', 'Selesaikan semua modul dengan 0 Wrong Answer (kuis + tantangan)', 9),
('bookworm',          'Bookworm',          'endgame',     'Lulus kuis di seluruh 6 modul (>= 3/5 benar)', 10),
('all_complete',      'All Complete',      'endgame',     'Dapatkan semua 6 badge modul', 11)
ON CONFLICT (code) DO NOTHING;

-- Hubungkan badge modul ke stage-nya (setelah stages.module_number diisi).
UPDATE badges b SET stage_id = s.id
FROM stages s
WHERE b.category = 'module' AND s.module_number = b.position AND b.stage_id IS NULL;


-- =====================================================================
-- 5. KOMPETISI
--    Tabel dasar sama dengan migrations/postponed/004 (dibuat jika belum ada),
--    lalu ditambah kolom sesuai dokumen KOMPETISI PROMNET PYVENTURE.
-- =====================================================================
CREATE TABLE IF NOT EXISTS competitions (
    id              SERIAL PRIMARY KEY,
    slug            TEXT NOT NULL UNIQUE,              -- URL: /competition/python-starter-challenge
    title           TEXT NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    starts_at       TIMESTAMPTZ NOT NULL,
    ends_at         TIMESTAMPTZ NOT NULL,
    penalty_minutes INT NOT NULL DEFAULT 0,      -- tidak dipakai (penilaian tanpa penalti waktu)
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at)
);
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS subtitle       TEXT NOT NULL DEFAULT '';
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS created_as     TEXT NOT NULL DEFAULT 'pyVenture'; -- "Create as"
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS created_by     UUID REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS access         TEXT NOT NULL DEFAULT 'public'
    CHECK (access IN ('public', 'private'));
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS python_version TEXT NOT NULL DEFAULT '3.12';
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS rules          TEXT[] NOT NULL DEFAULT '{}'; -- "Aturan Kompetisi"
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS scoring_rules  TEXT[] NOT NULL DEFAULT '{}'; -- "Ketentuan Penilaian"
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS banner_url     TEXT NOT NULL DEFAULT '';
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS prize_pool     BIGINT;                        -- "Total Hadiah Pool" (Rupiah)
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS reward_note    TEXT NOT NULL DEFAULT '';      -- mis. "+5.000 XP & Lencana GM"

-- Soal kompetisi memakai tabel exercises + test_cases (exercises.is_public = false
-- supaya tidak muncul di Learning). Sample 1 & 2 = test_cases dengan is_hidden = false.
CREATE TABLE IF NOT EXISTS competition_problems (
    id             SERIAL PRIMARY KEY,
    competition_id INT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
    exercise_id    INT NOT NULL REFERENCES exercises(id)    ON DELETE RESTRICT,
    label          TEXT NOT NULL,                       -- "1".."5" atau A, B, C
    points         INT NOT NULL DEFAULT 100,            -- 800 / 900 / 1000 / 1100 / 1200
    UNIQUE (competition_id, label),
    UNIQUE (competition_id, exercise_id)
);
ALTER TABLE competition_problems ADD COLUMN IF NOT EXISTS position    INT  NOT NULL DEFAULT 0;
ALTER TABLE competition_problems ADD COLUMN IF NOT EXISTS constraints TEXT[] NOT NULL DEFAULT '{}'; -- "Batasan"

CREATE TABLE IF NOT EXISTS competition_submissions (
    id         BIGSERIAL PRIMARY KEY,
    problem_id INT  NOT NULL REFERENCES competition_problems(id) ON DELETE CASCADE,
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    code       TEXT NOT NULL,
    status     TEXT NOT NULL CHECK (status IN ('accepted', 'wrong_answer', 'runtime_error', 'timeout')),
    passed     INT NOT NULL,
    total      INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_comp_sub_problem_user ON competition_submissions (problem_id, profile_id);

-- Peserta yang menekan "Ikuti Kompetisi" (dibutuhkan untuk kompetisi private & jumlah peserta).
CREATE TABLE IF NOT EXISTS competition_participants (
    competition_id INT  NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
    profile_id     UUID NOT NULL REFERENCES profiles(id)     ON DELETE CASCADE,
    joined_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (competition_id, profile_id)
);

-- Hadiah per peringkat (isi menyesuaikan desain UI/UX).
CREATE TABLE IF NOT EXISTS competition_prizes (
    id             SERIAL PRIMARY KEY,
    competition_id INT  NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
    rank_from      INT  NOT NULL CHECK (rank_from >= 1),
    rank_to        INT  NOT NULL,
    reward         TEXT NOT NULL,                       -- mis. "Sertifikat + 500 XP"
    CHECK (rank_to >= rank_from)
);

-- Leaderboard kompetisi: skor = jumlah poin soal yang accepted (maks sekali per soal, salah = 0).
-- Seri -> yang menyelesaikan lebih cepat (waktu accepted terakhir paling awal) di atas.
CREATE OR REPLACE VIEW competition_leaderboard AS
WITH first_ac AS (
    SELECT cs.profile_id, cp.competition_id, cp.id AS problem_id, cp.points,
           MIN(cs.created_at) AS solved_at
    FROM competition_submissions cs
    JOIN competition_problems cp ON cp.id = cs.problem_id
    WHERE cs.status = 'accepted'
    GROUP BY cs.profile_id, cp.competition_id, cp.id, cp.points
)
SELECT competition_id,
       profile_id,
       COUNT(*)            AS solved,
       SUM(points)::INT    AS score,
       MAX(solved_at)      AS finished_at,
       RANK() OVER (PARTITION BY competition_id
                    ORDER BY SUM(points) DESC, MAX(solved_at) ASC) AS rank
FROM first_ac
GROUP BY competition_id, profile_id;


-- =====================================================================
-- 6. SKOR USER (dipakai progres, dashboard, dan leaderboard global)
--    XP = poin tantangan (sudah termasuk penalti 30%) + skor kuis yang lulus.
--    Skor leaderboard = XP x 10 (dihitung di aplikasi).
-- =====================================================================
CREATE OR REPLACE VIEW user_scores AS
SELECT p.id AS profile_id,
       p.username,
       COALESCE(ex.points, 0) + COALESCE(qz.points, 0) AS xp,
       COALESCE(ex.solved, 0)                          AS exercises_solved,
       COALESCE(bd.n, 0)                               AS badges,
       GREATEST(ex.last_at, qz.last_at)                AS last_activity
FROM profiles p
LEFT JOIN (
    SELECT ep.profile_id, SUM(ep.points_awarded)::INT AS points, COUNT(*)::INT AS solved,
           MAX(ep.solved_at) AS last_at
    FROM exercise_progress ep
    JOIN exercises e ON e.id = ep.exercise_id
    WHERE ep.solved_at IS NOT NULL AND e.stage_id IS NOT NULL AND e.is_public
    GROUP BY ep.profile_id
) ex ON ex.profile_id = p.id
LEFT JOIN (
    SELECT profile_id, SUM(score)::INT AS points, MAX(finished_at) AS last_at
    FROM quiz_attempts WHERE passed
    GROUP BY profile_id
) qz ON qz.profile_id = p.id
LEFT JOIN (
    SELECT profile_id, COUNT(*)::INT AS n FROM user_badges GROUP BY profile_id
) bd ON bd.profile_id = p.id;

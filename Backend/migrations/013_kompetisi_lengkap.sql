-- 013: Kompetisi lengkap: kode undangan, freeze leaderboard, hadiah XP per peringkat,
-- dan soal buatan user. Aman dijalankan ulang. Jalankan setelah 011 & 012.

-- ---------------------------------------------------------------------
-- 1. Kompetisi: kode undangan (publik & private) + lama freeze papan peringkat
-- ---------------------------------------------------------------------
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS invite_code    TEXT;
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS freeze_minutes INT NOT NULL DEFAULT 60
    CHECK (freeze_minutes >= 0);

-- Kompetisi lama diberi kode undangan acak (8 karakter).
UPDATE competitions
SET invite_code = upper(substr(md5(random()::text || id::text || clock_timestamp()::text), 1, 8))
WHERE invite_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS competitions_invite_code_key ON competitions (invite_code);

-- ---------------------------------------------------------------------
-- 2. Hadiah per peringkat: XP (makin turun per peringkat) + catatan
--    Tabel competition_prizes sudah ada sejak 011; satu baris per peringkat.
-- ---------------------------------------------------------------------
ALTER TABLE competition_prizes ADD COLUMN IF NOT EXISTS xp INT NOT NULL DEFAULT 0 CHECK (xp >= 0);

-- XP hadiah yang sudah diberikan (sekali per peserta per kompetisi).
CREATE TABLE IF NOT EXISTS competition_prize_awards (
    competition_id INT  NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
    profile_id     UUID NOT NULL REFERENCES profiles(id)     ON DELETE CASCADE,
    rank           INT  NOT NULL,
    xp             INT  NOT NULL,
    awarded_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (competition_id, profile_id)
);

-- ---------------------------------------------------------------------
-- 3. Soal buatan user (dipakai di kompetisi buatannya; tidak muncul di Learning)
-- ---------------------------------------------------------------------
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- 4. Skor user: XP hadiah kompetisi ikut dihitung (kolom tetap sama dengan 011)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW user_scores AS
SELECT p.id AS profile_id,
       p.username,
       COALESCE(ex.points, 0) + COALESCE(qz.points, 0) + COALESCE(pz.points, 0) AS xp,
       COALESCE(ex.solved, 0)                          AS exercises_solved,
       COALESCE(bd.n, 0)                               AS badges,
       GREATEST(ex.last_at, qz.last_at, pz.last_at)    AS last_activity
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
    SELECT profile_id, SUM(xp)::INT AS points, MAX(awarded_at) AS last_at
    FROM competition_prize_awards
    GROUP BY profile_id
) pz ON pz.profile_id = p.id
LEFT JOIN (
    SELECT profile_id, COUNT(*)::INT AS n FROM user_badges GROUP BY profile_id
) bd ON bd.profile_id = p.id;

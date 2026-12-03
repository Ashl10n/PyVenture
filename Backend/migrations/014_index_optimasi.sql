-- 014: Index tambahan untuk query yang sering dipanggil. Aman dijalankan ulang.
-- Jalankan setelah 013. Hanya menambah index (tidak mengubah data).

-- Daftar kompetisi: "kompetisi yang saya ikuti" (visibilitas private, status joined).
-- PK (competition_id, profile_id) tidak bisa dipakai untuk mencari per profile_id.
CREATE INDEX IF NOT EXISTS idx_comp_participants_profile
    ON competition_participants (profile_id);

-- Bank soal: soal buatan user (sebagian besar baris NULL, jadi cukup index parsial).
CREATE INDEX IF NOT EXISTS idx_exercises_created_by
    ON exercises (created_by) WHERE created_by IS NOT NULL;

-- Leaderboard kompetisi: hanya submission accepted yang dihitung, per soal, urut waktu
-- (dipakai juga untuk cutoff masa freeze).
CREATE INDEX IF NOT EXISTS idx_comp_sub_accepted
    ON competition_submissions (problem_id, created_at) WHERE status = 'accepted';

-- 016: Lupa sandi (POST /api/auth/forgot lalu /api/auth/reset).
-- Strukturnya sama dengan email_verifications: satu baris per user, kode terbaru saja.

CREATE TABLE IF NOT EXISTS password_resets (
    profile_id   UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    code_hash    TEXT        NOT NULL,                -- HMAC dari kode, bukan kode asli
    expires_at   TIMESTAMPTZ NOT NULL,
    attempts     INT         NOT NULL DEFAULT 0,      -- batas salah tebak
    last_sent_at TIMESTAMPTZ NOT NULL DEFAULT now()   -- untuk jeda kirim ulang
);

-- Tidak dibaca lewat Data API Supabase (lihat 015).
ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;

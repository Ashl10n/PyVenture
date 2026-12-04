-- 018: Pengaturan profil (nama tampilan, bio, avatar, banner) dan pertemanan.
-- Aman dijalankan ulang.

-- ---------- Profil ----------
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS display_name  TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bio           TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS location      TEXT;
-- Banner bawaan (gradien) bila belum mengunggah gambar banner sendiri.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS banner_preset TEXT NOT NULL DEFAULT 'summit';
-- Warna aksen profil (dipakai cincin avatar & tombol di halaman profil).
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS accent        TEXT NOT NULL DEFAULT 'peach';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS updated_at    TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_display_name_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_display_name_check CHECK (char_length(display_name) <= 40);
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_bio_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_bio_check CHECK (char_length(bio) <= 160);
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_location_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_location_check CHECK (char_length(location) <= 40);

-- Username unik tanpa membedakan huruf besar/kecil (pencarian & halaman /u/:username).
CREATE UNIQUE INDEX IF NOT EXISTS uq_profiles_username_lower ON profiles (lower(username));

-- Gambar avatar/banner disimpan di database (sudah dikecilkan di browser, maks ~1 MB),
-- dipisah dari profiles supaya query profil tidak ikut membaca byte gambar.
CREATE TABLE IF NOT EXISTS profile_media (
    profile_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    kind         TEXT NOT NULL CHECK (kind IN ('avatar', 'banner')),
    content_type TEXT NOT NULL,
    data         BYTEA NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (profile_id, kind)
);

-- ---------- Pertemanan ----------
-- Satu baris per pasangan. requester mengirim permintaan; status 'accepted' = berteman.
CREATE TABLE IF NOT EXISTS friendships (
    id           BIGSERIAL PRIMARY KEY,
    requester_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    addressee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    accepted_at  TIMESTAMPTZ,
    CHECK (requester_id <> addressee_id)
);

-- A->B dan B->A dianggap pasangan yang sama.
CREATE UNIQUE INDEX IF NOT EXISTS uq_friendships_pair
    ON friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON friendships (addressee_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON friendships (requester_id, status);

-- Kunci dari Data API Supabase (lihat 015).
ALTER TABLE profile_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships   ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON profile_media, friendships FROM anon, authenticated;
    REVOKE ALL ON SEQUENCE friendships_id_seq FROM anon, authenticated;
  END IF;
END $$;

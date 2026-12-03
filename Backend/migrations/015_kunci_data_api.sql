-- 015: Kunci tabel dari Data API Supabase (PostgREST).
--
-- Kenapa: Supabase otomatis membuka semua tabel di schema public lewat REST API
-- untuk role anon/authenticated (anon key ada di dokumen publik Supabase dan mudah
-- ditebak/ditemukan). Tanpa RLS, siapa pun bisa membaca profiles.password_hash,
-- jawaban test tersembunyi, solusi, dsb.
--
-- PyVenture tidak memakai Data API sama sekali: semua akses lewat backend Go yang
-- konek sebagai owner tabel (postgres), dan owner tidak terkena RLS. Jadi aman
-- untuk: (1) menyalakan RLS tanpa policy apa pun di semua tabel (= tolak semua
-- akses anon/authenticated), (2) mencabut hak anon/authenticated di schema public,
-- termasuk VIEW (view berjalan dengan hak owner, jadi RLS saja tidak cukup).
--
-- Idempoten: aman dijalankan ulang, dan juga mengunci tabel yang dibuat nanti
-- (lewat ALTER DEFAULT PRIVILEGES). Jalankan migrasi ini lagi setelah menambah
-- tabel baru supaya RLS-nya ikut menyala.

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
  END LOOP;

  -- Role anon/authenticated hanya ada di Supabase; di Postgres biasa dilewati.
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
  END IF;
END $$;

-- Cek (harus kosong): tabel public yang RLS-nya belum menyala.
-- SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity;

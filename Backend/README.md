# PyVenture Backend (Go)

Semua data dan penilaian ada di sini: modul + materi, kuis pilihan ganda, tantangan coding
(dinilai strict), poin/EXP + penalti, badge, leaderboard, dan kompetisi.

## Menjalankan
1. Jalankan SQL berurutan lewat Supabase SQL Editor (yang sudah pernah dijalankan boleh dilewati):
   - migrasi: `000` (lewati jika `profiles` sudah ada), `001`, `002`, `003`, `006`, `007`, `008`, `009`, `010`, `011`, `012`, `013`, `014`, `015`, `016`, `017`, `018`, `019`, `020`;
   - konten: file di `migrations/seed/` (urutan ada di `migrations/seed/README.md`).
2. Salin `.env.example` menjadi `.env` lalu isi `DATABASE_URL` dan `JWT_SECRET`.
   Server **tidak** membaca file `.env` sendiri: muat dulu ke shell, mis. di Git Bash
   `set -a; source .env; set +a`, atau set variabelnya di run configuration editor.
3. `go mod tidy` lalu `go run .`
   Di Windows, ganti `PYTHON_BIN` dengan `python` atau `py`. Pengukuran memori di panel
   Terminal hanya tersedia di Linux; di Windows nilainya 0 (tampilkan "-" di UI).
4. Tes: `go test ./...` (butuh `python3` terpasang).

## Endpoint
Semua kecuali `/api/auth/*` butuh header `Authorization: Bearer <token>`.

| Method | Path | Fungsi |
|---|---|---|
| POST | /api/auth/register, /login, /verify, /resend | akun + JWT (verifikasi email kode 6 digit) |
| POST | /api/auth/forgot, /reset | lupa sandi: kode 6 digit ke email, lalu `{email, code, password}` -> sandi baru + login |
| GET | /api/map | peta: level -> modul + status locked/unlocked/completed |
| GET | /api/stages/{slug} | modul: info, status kuis, daftar tantangan (E1..H1) + statusnya |
| GET | /api/stages/{slug}/module | materi modul (Markdown), status baca, catatan milikmu |
| PUT | /api/sections/{id}/note | simpan catatan `{"note": "..."}` |
| POST | /api/sections/{id}/complete | tandai sub-materi sudah dibaca |
| GET | /api/stages/{slug}/quiz | status kuis modul (lulus?, skor, percobaan berjalan) |
| POST | /api/stages/{slug}/quiz/attempts | mulai/lanjutkan kuis: soal acak dari bank soal, tanpa kunci |
| POST | /api/quiz/attempts/{id}/submit | `{"answers": {"<question_id>": <option_id> \| [<option_id>, ...]}}` (angka untuk pilihan ganda, array untuk checkbox / urutan) -> nilai + pembahasan |
| GET | /api/exercises/{slug} | soal tantangan, format I/O, contoh, aturan kode, hint, progres |
| GET | /api/exercises/{slug}/context | header halaman editor: modul + chip E1/E2/M1/H1 |
| POST | /api/exercises/{slug}/run | Jalankan Kode `{"code", "stdin"?}`: tidak dinilai/disimpan |
| POST | /api/exercises/{slug}/submit | Submit Solusi: cek aturan, nilai semua test, simpan, poin, badge |
| GET | /api/exercises/{slug}/solution | pembahasan + kunci jawaban (403 sebelum pernah gagal/selesai) |
| POST | /api/exercises/{slug}/hints/next | buka satu hint lagi |
| GET | /api/me/progress | dashboard: XP, level, modul selesai/berikutnya, semua badge |
| GET | /api/leaderboard | top 10 + posisimu (skor = XP x 10) |
| GET, POST | /api/competitions | daftar kompetisi (private hanya untuk pembuat/peserta) / buat kompetisi (**hanya admin**, `ADMIN_EMAILS`) lengkap: jadwal, durasi, aturan, soal (bank / buat sendiri), hadiah XP per peringkat |
| GET | /api/competitions/bank | (hanya admin) bank soal untuk kompetisi: tantangan modul, soal kompetisi, soal buatanmu |
| POST | /api/competitions/join-code | `{"code": "ABCD2345"}` ikut kompetisi publik/private lewat kode undangan -> `{slug}` |
| GET | /api/competitions/{slug} | detail; soal muncul setelah kompetisi dimulai |
| POST | /api/competitions/{slug}/join | ikut kompetisi publik |
| POST | /api/competitions/{slug}/problems/{label}/run, /submit | jalankan contoh / submit (hanya saat berjalan) |
| GET | /api/competitions/{slug}/leaderboard | peringkat (nama + poin) + posisimu; dibekukan di masa freeze (`frozen: true`) |

## Aturan penilaian (SISTEM BADGE DAN NILAI)
- **Kunci**: modul pertama terbuka; modul berikutnya terbuka setelah modul sebelumnya selesai
  (kuis lulus + 6/6 tantangan Success). Tantangan terkunci sampai kuis modul lulus, lalu
  dikerjakan berurutan E -> M -> H.
- **Kuis**: 5 soal acak dari bank soal modul, lulus jika benar >= 3, percobaan tidak dibatasi,
  2 poin per soal benar dari percobaan yang lulus. Kuis yang sudah lulus tidak bisa diulang.
  Tiga jenis soal (`quiz_questions.kind`, migrasi `017`): `single` (pilihan ganda), `multiple`
  (checkbox, benar jika semua pilihan benar dicentang dan tidak ada yang salah), `order` (drag & drop,
  benar jika urutannya persis `quiz_options.sort_order`). Tiap percobaan selalu berisi 1 soal `multiple`
  + 1 soal `order` (bila ada di bank soal), sisanya pilihan ganda. Pilihan soal `order` dikirim teracak
  dan tidak pernah langsung dalam urutan benar.
- **Tantangan (strict)**:
  - Aturan kode ("Wajib menggunakan ..." / "Tidak boleh ...") dicek sebelum dijalankan.
    Komentar dan isi string tidak dihitung, dan spasi diabaikan (`print( "5" )` = `print("5")`).
    Pelanggaran = `rule_violation`.
  - Output dibandingkan persis (spasi di ujung baris diabaikan), atau dengan regex bila
    `test_cases.match_mode = 'regex'` (mis. tahun berjalan).
  - Benar di submit pertama = poin penuh (10/30/50). Pernah gagal (termasuk `rule_violation`,
    syntax error) = -30% flat (7/21/35). Poin diberikan sekali; setelah selesai, submit
    berikutnya tidak mengubah progres.
  - Pembahasan + kunci jawaban baru terbuka setelah gagal minimal sekali atau sudah selesai.
- **Level**: 150 EXP per level (Novice, Apprentice, Coder, Expert, Master, Grandmaster), tidak pernah turun.
- **Badge** diberikan otomatis setelah submit tantangan / kuis (logika di `internal/achievement`).
- **Leaderboard**: skor = EXP x 10; seri -> badge lebih banyak -> aktivitas terakhir lebih awal.
- **Kompetisi**: benar = seluruh bobot soal, salah = 0, tiap soal dinilai sekali; seri -> selesai lebih cepat.
  Papan peringkat dibekukan 60 menit terakhir (kompetisi < 2 jam: separuh durasi); setelah selesai tampil hasil asli
  dan XP hadiah (wajib menurun per peringkat) otomatis masuk ke XP pemenang yang poinnya > 0.
  Soal buatan sendiri cukup berisi input test + solusi referensi; output yang benar dihitung server.

## Menambah konten sendiri
Modul, materi (Markdown), kuis, tantangan + test case, dan kompetisi diisi lewat SQL.
Lihat contoh lengkap di `migrations/seed/`.

## Mode penilaian kode
- Program biasa (Modul 1): dinilai dari stdout (`match_mode` `exact` / `regex`).
- **Mode fungsi** (Modul 2–6, kompetisi; `match_mode = 'function'`): `test_cases.input` berisi pemanggilan,
  mis. `ganjil_genap(4)`. Sandbox menjalankan kode user, memanggil ekspresi itu, lalu mengirim nilai
  return dalam bentuk kanonik. Go membandingkannya dengan `expected_output`. Jawaban yang hanya mencetak
  (`print`) mendapat pesan "tidak me-return nilainya". Detail: [migrations/seed/README.md](migrations/seed/README.md).

## Catatan keamanan (penting)
Kode user dijalankan `PythonRunner` dengan sandbox berlapis, tanpa Docker:
1. **Batas kernel** ([sandbox_boot.py](internal/learning/sandbox_boot.py)): memori (`RUN_MEMORY_MB`),
   waktu CPU, ukuran file 1 MB, maks 64 file terbuka, dan tidak bisa membuat proses baru.
2. **Audit hook Python**: memblokir jaringan, `subprocess`/`os.system`/`fork`/`exec`, `ctypes`,
   dan akses file di luar folder kerja sementara (membaca hanya boleh di folder library Python).
   Jadi `.env`, `/etc/*`, dan `/proc/*/environ` tidak bisa dibaca.
3. **Isolasi proses Linux** ([sandbox_linux.go](internal/learning/sandbox_linux.go)): jika server
   berjalan sebagai root (seperti di [Dockerfile](Dockerfile)), proses user diturunkan ke user
   `nobody`. Jika platform mengizinkan, proses user juga dijalankan tanpa jaringan (network namespace).
   Kalau platform menolak, runner otomatis turun ke tingkat berikutnya dan mencatatnya di log.

Saat start, server menjalankan **self-check** (mencoba membaca file sistem, membuka socket,
menjalankan subprocess / `_posixsubprocess.fork_exec`, dan memastikan kode user tidak berjalan
sebagai root). Di production, server menolak start jika ada yang lolos, dan juga menolak
menjalankan kode user sebagai root tanpa isolasi proses (jika container tidak mengizinkan
turun ke user `nobody`, server gagal start alih-alih diam-diam memakai sandbox yang lemah). Tingkat
isolasi yang aktif dicetak di log: `sandbox: ...`.

**Rate limit** (per IP, atau per user untuk run/submit; di memori, per instance): login 10/menit,
daftar 5 lalu 1 per 2 menit, verifikasi & reset sandi 10 lalu 1 per 30 detik, kirim ulang kode
3/menit per IP + 5 lalu 1 per jam per email, run/submit 15 lalu 1 per 4 detik per user, semua API
120 lalu 4/detik per IP. IP klien dibaca dari `CLIENT_IP_HEADER` (production default
`True-Client-IP` dari Cloudflare di depan Render; di Railway isi `X-Real-IP`; `X-Forwarded-For`
tidak dipakai karena bisa dipalsukan). Jika header itu tidak ada, log mencetak peringatan sekali.

Batasan: sandbox ini cukup untuk menahan kode iseng di platform belajar (~100 user), tetapi
tidak sekuat container/VM terpisah. Untuk skala besar/publik luas, jalankan eksekusi kode
di layanan terpisah. Di macOS, batas memori tidak ditegakkan (keterbatasan OS).

## Deploy production (Railway + Vercel + Brevo + Supabase)
Email dikirim lewat HTTP API Brevo (gratis 300 email/hari), jadi tidak bergantung pada port SMTP.

0. **Supabase**: jalankan migrasi lalu seed (lihat *Menjalankan* di atas). Checklist:
   - [ ] migrasi `000`–`020` (tidak ada `004`/`005`, keduanya sudah dihapus);
   - [ ] **`015_kunci_data_api.sql` wajib**: mengunci semua tabel dari Data API Supabase (tanpa ini,
     `profiles.password_hash` bisa dibaca siapa pun yang punya anon key). Jalankan ulang setiap kali
     menambah tabel baru. Cek: query di akhir file 015 harus kosong;
   - [ ] seed `00_hapus_kurikulum_contoh.sql` (sekali), `stage1–6`, `learning1–6`, `quiz1–6`, `quiz_variasi.sql`, `hints.sql`, `competition1.sql`;
   - [ ] **jangan** jalankan `seed/competition2_uji.sql` di produksi (membuat akun bot & kompetisi uji);
   - [ ] `competition1.sql` berdurasi 24 jam sejak dijalankan: jalankan tepat sebelum kompetisi dibuka;
   - [ ] jangan jalankan ulang `011` setelah `013` (view `user_scores` kembali ke versi lama tanpa XP kompetisi).
1. **Brevo**: daftar di brevo.com, lalu *Senders, Domains & Dedicated IPs > Senders > Add a sender*
   dan verifikasi alamat pengirim. Buat API key di *SMTP & API > API Keys*.
2. **Railway** (backend). Free plan: $1 kredit/bulan tanpa kartu, akun baru dapat trial $5 selama 30 hari.
   Server ini menyala terus dan memakan RAM; aktifkan *Serverless* (app tidur saat tidak ada traffic)
   untuk menghemat kredit.
   1. *New Project → Deploy from GitHub repo* → pilih repo, lalu di service: *Settings → Source →
      Root Directory* = `Backend` (Dockerfile terdeteksi otomatis).
   2. *Variables*:

      | Env | Nilai |
      |---|---|
      | `DATABASE_URL` | connection string Supabase **Session pooler** (`...pooler.supabase.com:5432`, `sslmode=require`). Host *Direct connection* (`db.<ref>.supabase.co`) hanya IPv6. |
      | `JWT_SECRET` | secret **baru**: `openssl rand -hex 32` |
      | `CORS_ORIGIN` | URL frontend, mis. `https://pyventure.vercel.app` (koma untuk lebih dari satu; path seperti `/register` otomatis dibuang) |
      | `MAIL_PROVIDER` | `brevo` |
      | `BREVO_API_KEY` | API key Brevo |
      | `MAIL_FROM` | alamat pengirim yang sudah diverifikasi di Brevo |
      | `ADMIN_EMAILS` | email akun admin (koma untuk lebih dari satu); hanya admin yang bisa membuat kompetisi |
      | `CLIENT_IP_HEADER` | **`X-Real-IP`** (IP asli klien di Railway; tanpa ini semua user dianggap satu IP dan rate limit login berlaku bersama) |
      | `PORT` | `8080` (diset eksplisit supaya cocok dengan port domain di langkah 3) |
      | `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | `30` (server menunggu request yang sedang dinilai selesai, maks 25 detik, sebelum berhenti saat redeploy) |
      | `MAIL_FROM_NAME` | opsional, default `PyVenture` |
      | `RUN_MEMORY_MB` | opsional, default `128` per eksekusi kode |
      | `MAX_CONCURRENT_RUNS` | opsional, default `2`; `RUN_MEMORY_MB × MAX_CONCURRENT_RUNS` + server harus muat di RAM |
      | `RUN_TIMEOUT_SECONDS` | opsional, default `3`; naikkan (mis. `5`) bila jawaban benar sering kena "timeout" |

      `APP_ENV=production` dan `PYTHON_BIN` sudah diatur di Dockerfile.
   3. *Settings → Networking → Generate Domain* (port `8080`) → dapat URL `https://xxx.up.railway.app`.
   4. *Settings → Deploy → Healthcheck Path* = `/healthz` (juga mengecek koneksi database).
3. **Vercel** (frontend): *Root Directory* = `FrontEnd`, *Framework* = Vite. Set env
   `VITE_API_URL` ke URL Railway (mis. `https://xxx.up.railway.app`, tanpa `/` di akhir)
   untuk Production **dan** Preview; build Vercel sengaja gagal jika kosong atau bukan https.
   URL Vercel yang dipakai harus tercantum persis di `CORS_ORIGIN` backend (tidak ada wildcard,
   jadi URL preview acak tidak akan bisa login kecuali ditambahkan).
4. Cek *Deploy Logs* Railway, harus ada:
   - `sandbox: user nobody...` (bukan "tanpa isolasi"). Jika server gagal start karena isolasi sandbox,
     container tidak mengizinkan turun ke user `nobody`; jangan dipaksa jalan tanpa isolasi;
   - `email: brevo`;
   - `CORS diizinkan untuk: https://<url-vercel>`;
   - tidak ada `PERINGATAN: ADMIN_EMAILS kosong` dan tidak ada `PERINGATAN: header X-Real-IP tidak ada`.

   Lalu daftar akun baru dari URL Vercel dan pastikan email kode masuk (cek juga folder spam).

Dengan `APP_ENV=production`, server **menolak start** jika `JWT_SECRET` < 32 karakter/placeholder,
`CORS_ORIGIN` bukan https atau masih localhost, `DATABASE_URL` memakai `sslmode=disable`,
`MAIL_PROVIDER` masih `console`, atau self-check sandbox gagal.

### Alternatif: Render
Render free: 512 MB RAM, 0.1 CPU, tidur setelah 15 menit tanpa traffic (request pertama
setelahnya ±1 menit). *New > Web Service*, *Root Directory* = `Backend`, *Language* = Docker,
*Instance Type* = Free. Variables sama seperti tabel Railway, **kecuali**: `CLIENT_IP_HEADER` tidak
perlu diisi (default `True-Client-IP` dari Cloudflare di depan Render), `PORT` dan
`RAILWAY_DEPLOYMENT_DRAINING_SECONDS` tidak perlu. *Settings > Health Check Path* = `/healthz`.
Karena hanya 0.1 CPU, start Python bisa lambat: pertimbangkan `RUN_TIMEOUT_SECONDS=5`.

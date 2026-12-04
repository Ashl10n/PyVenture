# PyVenture Frontend (React + Vite)

Semua data (modul, materi, kuis, tantangan, kompetisi) dan semua penilaian kode ada di
backend Go. Frontend tidak menyimpan soal, kunci jawaban, maupun poin.

## Menjalankan
1. Jalankan backend dulu (lihat `../Backend/README.md`).
2. Salin `.env.example` menjadi `.env.local` bila backend tidak berjalan di `http://localhost:8080`.
3. `npm install`, lalu `npm run dev`.

`CORS_ORIGIN` di backend harus sama dengan alamat dev server (default `http://localhost:5173`).

## Deploy ke Vercel (gratis)
1. *Add New → Project*, pilih repo, set **Root Directory** = `FrontEnd` (framework Vite terdeteksi otomatis).
2. *Environment Variables*: `VITE_API_URL` = URL backend di Railway (mis. `https://xxx.up.railway.app`, tanpa `/` di akhir) untuk Production dan Preview.
3. Deploy. `vercel.json` mengarahkan semua path ke `index.html`, supaya refresh halaman seperti
   `/dashboard` tidak 404 (aplikasi memakai `BrowserRouter`), serta menambah header keamanan dan
   cache panjang untuk `/assets/*` (nama file berisi hash, aman di-cache selamanya).
4. Isi `CORS_ORIGIN` di backend (Railway) dengan URL Vercel yang didapat, mis. `https://pyventure.vercel.app`.

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm run dev` | dev server |
| `npm run lint` | oxlint |
| `npm run build` | build produksi ke `dist/` |

## Struktur
- `src/lib/api.js`: semua pemanggilan API + sesi login (token JWT).
- `src/lib/useApi.js`: hook memuat data dari API (loading / error / reload).
- `src/pages/`: halaman. Semua kecuali landing, login, register, dan verifikasi butuh login.
- `src/components/`: Navbar, Footer, PageState (tampilan memuat/error), LiveStandings, Countdown, editor & penjelasan error.

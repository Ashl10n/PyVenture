import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Build produksi tanpa VITE_API_URL akan memanggil http://localhost:8080 milik
// pengunjung (lihat src/lib/api.js) -> semua request gagal. Di Vercel/CI build
// langsung digagalkan supaya salah konfigurasi ketahuan sebelum ter-deploy.
function checkApiUrl(mode) {
  if (mode !== 'production') return
  const url = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL
  const strict = Boolean(process.env.VERCEL || process.env.CI)
  let problem = ''
  if (!url) problem = 'VITE_API_URL belum di-set'
  else if (strict && !url.startsWith('https://'))
    problem = `VITE_API_URL harus https:// di produksi (sekarang: ${url})`
  if (!problem) return
  if (strict) throw new Error(`${problem}. Set di Vercel > Settings > Environment Variables.`)
  console.warn(`[peringatan] ${problem}; build ini akan memakai http://localhost:8080.`)
}

// og:image / og:url harus URL absolut supaya preview link (WhatsApp, IG, Discord)
// muncul. Diambil dari VITE_SITE_URL, atau otomatis dari domain produksi Vercel.
function siteUrl(mode) {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return (env.VITE_SITE_URL || (vercel ? `https://${vercel}` : '')).replace(/\/+$/, '')
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  checkApiUrl(mode)
  const site = siteUrl(mode)
  return {
    plugins: [
      react(),
      {
        name: 'site-url',
        transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', site),
      },
    ],
  }
})

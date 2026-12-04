import { Link } from "react-router-dom";
import { getSession } from "../lib/api.js";
import { useTitle } from "../lib/useTitle.js";
import "./verifypage.css";

/* 404: alamat tidak dikenal (link lama, salah ketik). */
export default function NotFoundPage() {
  useTitle("Halaman Tidak Ditemukan");
  const loggedIn = Boolean(getSession()?.token);
  return (
    <div className="verify-page">
      <main className="verify-card">
        <Link to="/" className="verify-brand" aria-label="Kembali ke beranda">
          <img className="verify-brand-logo" src="/pyventure.png" alt="" />
          <span className="verify-brand-name">PyVenture</span>
          <span className="verify-brand-sub">Expedition Gateway</span>
        </Link>
        <h1 className="verify-title">404: Jalur ini belum dipetakan</h1>
        <p className="verify-desc">
          Halaman yang kamu cari tidak ada atau sudah dipindah. Kembali ke base camp dan lanjutkan ekspedisimu.
        </p>
        <Link to={loggedIn ? "/dashboard" : "/"} className="verify-submit" style={{ textDecoration: "none" }}>
          {loggedIn ? "Ke Dashboard" : "Ke Beranda"}
        </Link>
      </main>
    </div>
  );
}

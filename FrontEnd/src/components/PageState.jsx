import { Link } from "react-router-dom";
import "./PageState.css";

/* Tampilan saat data halaman sedang dimuat atau gagal dimuat.
   403 = konten masih terkunci (mis. modul sebelumnya belum selesai). */
export default function PageState({ error, backTo, backLabel = "Kembali", onRetry }) {
  if (!error) {
    return (
      <div className="page-state" role="status">
        <span className="page-state-spinner" aria-hidden="true" />
        Memuat...
      </div>
    );
  }
  const locked = error.status === 403;
  return (
    <div className="page-state is-error" role="alert">
      <strong>{locked ? "Masih terkunci" : error.status === 404 ? "Tidak ditemukan" : "Gagal memuat"}</strong>
      <p>{error.message}</p>
      <div className="page-state-actions">
        {onRetry && !locked && (
          <button type="button" onClick={onRetry}>
            Coba lagi
          </button>
        )}
        {backTo && <Link to={backTo}>{backLabel}</Link>}
      </div>
    </div>
  );
}

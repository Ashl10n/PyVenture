import { Component } from "react";

const RELOAD_KEY = "pyventure_chunk_reload";

// Setelah redeploy, file JS lama (nama ber-hash) sudah tidak ada di server. Tab yang
// masih terbuka gagal memuat halaman lazy -> cukup muat ulang sekali.
function isChunkError(error) {
  const msg = String(error?.message || error);
  return /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(msg);
}

function reloadOnce() {
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return false;
    sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (isChunkError(error)) reloadOnce();
  }

  componentDidMount() {
    // Halaman berhasil tampil -> izinkan reload otomatis lagi di redeploy berikutnya.
    setTimeout(() => {
      try {
        sessionStorage.removeItem(RELOAD_KEY);
      } catch {
        /* storage diblokir: abaikan */
      }
    }, 5000);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const chunk = isChunkError(error);
    return (
      <div style={styles.page} role="alert">
        <div style={styles.card}>
          <img src="/pyventure.png" alt="" width="48" height="48" style={{ objectFit: "contain" }} />
          <h1 style={styles.title}>{chunk ? "Ada versi baru PyVenture" : "Ups, ekspedisi tersandung"}</h1>
          <p style={styles.text}>
            {chunk
              ? "Muat ulang halaman untuk memakai versi terbaru."
              : "Terjadi kesalahan tak terduga. Progresmu aman tersimpan di server, coba muat ulang halaman."}
          </p>
          <div style={styles.row}>
            <button type="button" style={styles.primary} onClick={() => window.location.reload()}>
              Muat Ulang
            </button>
            <a href="/dashboard" style={styles.secondary}>
              Ke Dashboard
            </a>
          </div>
          {import.meta.env.DEV && <pre style={styles.pre}>{String(error?.stack || error)}</pre>}
        </div>
      </div>
    );
  }
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "32px 16px",
    background: "linear-gradient(180deg, #2a5f8c 0%, #17375d 45%, #0b1830 100%)",
    color: "#e6edf7",
    fontFamily: '"Space Grotesk", "Segoe UI", Arial, sans-serif',
  },
  card: {
    width: "100%",
    maxWidth: 440,
    padding: 32,
    borderRadius: 14,
    background: "rgba(14, 22, 38, 0.85)",
    border: "1px solid rgba(255,255,255,0.08)",
    textAlign: "center",
  },
  title: { margin: "16px 0 8px", fontSize: 22 },
  text: { margin: 0, color: "#aecbee", lineHeight: 1.6, fontSize: 14 },
  row: { display: "flex", gap: 10, justifyContent: "center", marginTop: 22, flexWrap: "wrap" },
  primary: {
    padding: "11px 20px",
    border: 0,
    borderRadius: 8,
    background: "linear-gradient(90deg, #ffb396, #ffd9cc)",
    color: "#2a140c",
    fontWeight: 700,
    cursor: "pointer",
    font: "inherit",
  },
  secondary: {
    padding: "11px 20px",
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.18)",
    color: "#e6edf7",
    textDecoration: "none",
    fontWeight: 600,
  },
  pre: {
    marginTop: 20,
    maxHeight: 240,
    overflow: "auto",
    textAlign: "left",
    whiteSpace: "pre-wrap",
    fontSize: 11,
    color: "#ff9c85",
  },
};

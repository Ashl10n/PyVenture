import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { login, register, safeNext } from "../lib/api.js";
import { useTitle } from "../lib/useTitle.js";
import "./authpage.css";

const logoImg = "/pyventure.png"; // public/ (juga favicon & Navbar)

/* ---------- Ikon ---------- */
const Svg = ({ children, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    {children}
  </svg>
);

const UserIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
  </Svg>
);
const MailIcon = (p) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </Svg>
);
const KeyIcon = (p) => (
  <Svg {...p}>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l9-9M16 7l3 3M14 9l2 2" />
  </Svg>
);
const EyeIcon = (p) => (
  <Svg {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);
const EyeOffIcon = (p) => (
  <Svg {...p}>
    <path d="M3 3l18 18" />
    <path d="M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 7.6A17 17 0 0 0 2 12s3.5 6 10 6a10 10 0 0 0 4.2-.9" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </Svg>
);

/* ---------- Halaman Auth (login & register) ---------- */
export default function AuthPage({ mode = "login" }) {
  useTitle(mode === "register" ? "Daftar" : "Masuk");
  const isLogin = mode === "login";

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params] = useSearchParams();
  // Kembali ke halaman asal: dari RequireAuth (state.from) atau dari sesi kedaluwarsa (?next=).
  const backTo = safeNext(state?.from) ?? safeNext(params.get("next")) ?? "/dashboard";

  // App memasang key per mode, jadi state (termasuk error) otomatis bersih saat pindah login <-> register.
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isLogin) {
        await login({ email, password }, remember);
        navigate(backTo, { replace: true });
      } else {
        await register({ username, email, password });
        navigate("/verify", { state: { email, remember } });
      }
    } catch (err) {
      if (isLogin && err.status === 403) {
        // sandi benar, tapi email belum diverifikasi
        navigate("/verify", { state: { email, remember, fromLogin: true } });
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="auth-page">
      <div className="auth-shell">
        {/* ---------- Panel kiri ---------- */}
        <aside className="auth-aside">
          <div className="auth-aside-top">
            <Link to="/" className="auth-brand" aria-label="Kembali ke beranda">
              <img className="auth-brand-logo" src={logoImg} alt="" />
              <span className="auth-brand-text">
                <span className="auth-brand-name">PyVenture</span>
                <span className="auth-brand-sub">Expedition Gateway</span>
              </span>
            </Link>

            <h1 className="auth-title">
              {isLogin ? "Masuk" : "Daftar"} ke Dunia
              <br />
              PyVenture
            </h1>
            <p className="auth-desc">
              Kuasai sintaksis Python lewat penjelajahan dungeon logika dan
              taklukkan algoritma es.
            </p>
          </div>

          <blockquote className="auth-quote">
            “Setiap baris kode adalah jejak langkah menembus badai es
            ketidaktahuan.”
          </blockquote>
        </aside>

        {/* ---------- Panel kanan ---------- */}
        <main className="auth-main">
          <nav className="auth-tabs" aria-label="Pilih mode">
            <Link
              to="/login"
              className={`auth-tab${isLogin ? " is-active" : ""}`}
              aria-current={isLogin ? "page" : undefined}
            >
              Masuk (Login)
            </Link>
            <Link
              to="/register"
              className={`auth-tab${!isLogin ? " is-active" : ""}`}
              aria-current={!isLogin ? "page" : undefined}
            >
              Daftar (Register)
            </Link>
          </nav>

          <form className="auth-form" onSubmit={handleSubmit}>
            {!isLogin && (
              <div className="auth-field">
                <label htmlFor="auth-username" className="auth-label">
                  Nama Pengguna Petualang
                </label>
                <div className="auth-input-wrap">
                  <UserIcon className="auth-input-icon" width="16" height="16" />
                  <input
                    id="auth-username"
                    type="text"
                    className="auth-input"
                    placeholder="player_one"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="auth-email" className="auth-label">
                Identitas Petualang
              </label>
              <div className="auth-input-wrap">
                <MailIcon className="auth-input-icon" width="16" height="16" />
                <input
                  id="auth-email"
                  type="email"
                  className="auth-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <div className="auth-label-row">
                <label htmlFor="auth-password" className="auth-label">
                  Sandi Akses Portal
                </label>
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => navigate("/lupa-sandi", { state: { email } })}
                >
                  Lupa Sandi?
                </button>
              </div>
              <div className="auth-input-wrap">
                <KeyIcon className="auth-input-icon" width="16" height="16" />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  className="auth-input"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  minLength={isLogin ? undefined : 8}
                  maxLength={72}
                  required
                />
                <button
                  type="button"
                  className="auth-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOffIcon width="16" height="16" />
                  ) : (
                    <EyeIcon width="16" height="16" />
                  )}
                </button>
              </div>
            </div>

            <div className="auth-row">
              <label className="auth-check">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Ingat koordinat saya
              </label>
              {isLogin && <span className="auth-vault">Vault: Terenkripsi</span>}
            </div>

            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Memproses…" : `${isLogin ? "Masuk" : "Daftar"} Petualangan →`}
            </button>
            </form>

          {/* Login GitHub/Google belum ada di backend, jadi tombolnya tidak ditampilkan. */}
          <div className="auth-bottom">
            <p className="auth-legal">
              Email kamu hanya dipakai untuk login, kode verifikasi, dan reset sandi.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
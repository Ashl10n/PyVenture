import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { requestPasswordReset, resetPassword } from "../lib/api.js";
import { useTitle } from "../lib/useTitle.js";
import "./verifypage.css";
import "./forgotpage.css";

const logoImg = "/pyventure.png";
const COOLDOWN = 60; // detik, sama dengan jeda di server

/* Lupa sandi: (1) isi email -> kode 6 digit dikirim, (2) kode + sandi baru -> langsung login. */
export default function ForgotPage() {
  useTitle("Lupa Sandi");
  const navigate = useNavigate();
  const { state } = useLocation();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState(state?.email ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);

  const sendCode = async (e) => {
    e?.preventDefault();
    if (!email.trim()) {
      setError("Masukkan email akunmu.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setStep("code");
      setSeconds(COOLDOWN);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError("Kode harus 6 digit angka.");
    if (password.length < 8) return setError("Sandi baru minimal 8 karakter.");
    if (password !== confirm) return setError("Konfirmasi sandi tidak sama.");
    setError("");
    setLoading(true);
    try {
      await resetPassword({ email: email.trim(), code, password });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="verify-page">
      <main className="verify-card">
        <Link to="/" className="verify-brand" aria-label="Kembali ke beranda">
          <img className="verify-brand-logo" src={logoImg} alt="" />
          <span className="verify-brand-name">PyVenture</span>
          <span className="verify-brand-sub">Expedition Gateway</span>
        </Link>

        <h1 className="verify-title">Lupa Sandi?</h1>
        <p className="verify-desc">
          {step === "email"
            ? "Santai, masukkan email akunmu. Kami kirim kode 6 digit untuk membuat sandi baru."
            : `Kode sudah dikirim ke ${email}. Cek juga folder spam, ya.`}
        </p>

        {step === "email" ? (
          <form className="verify-form" onSubmit={sendCode} noValidate>
            <label className="forgot-field">
              <span>Email</span>
              <input
                type="email"
                className="forgot-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="nama@email.com"
                autoFocus
              />
            </label>
            {error && (
              <p className="verify-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="verify-submit" disabled={loading}>
              {loading ? "Mengirim…" : "Kirim Kode"}
            </button>
          </form>
        ) : (
          <form className="verify-form" onSubmit={submitReset} noValidate>
            <label className="forgot-field">
              <span>Kode 6 digit</span>
              <input
                className="forgot-input forgot-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                autoFocus
              />
            </label>
            <label className="forgot-field">
              <span>Sandi baru</span>
              <input
                type="password"
                className="forgot-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
              />
            </label>
            <label className="forgot-field">
              <span>Ulangi sandi baru</span>
              <input
                type="password"
                className="forgot-input"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            {error && (
              <p className="verify-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="verify-submit" disabled={loading}>
              {loading ? "Menyimpan…" : "Simpan Sandi Baru"}
            </button>
          </form>
        )}

        {step === "code" &&
          (seconds > 0 ? (
            <p className="verify-resend">Kirim ulang kode (00:{String(seconds).padStart(2, "0")})</p>
          ) : (
            <button type="button" className="verify-resend verify-resend-btn" onClick={sendCode}>
              Kirim ulang kode
            </button>
          ))}
        <Link to="/login" className="verify-resend verify-resend-btn forgot-back">
          Kembali ke halaman masuk
        </Link>
      </main>
    </div>
  );
}

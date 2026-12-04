import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import PageState from "../components/PageState.jsx";
import Avatar, { Banner } from "../components/Avatar.jsx";
import { ACCENTS, BANNERS } from "../lib/profileLook.js";
import { changePassword, deleteMedia, getMyProfile, updateProfile, updateSessionUser, uploadMedia } from "../lib/api.js";
import { prepareImage } from "../lib/image.js";
import { setMe } from "../lib/me.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./profile.css";

const LIMITS = { display_name: 40, bio: 160, location: 40 };
const FIELDS = ["username", "display_name", "bio", "location", "banner_preset", "accent"];
const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/;

const pick = (p) => Object.fromEntries(FIELDS.map((k) => [k, p[k] ?? ""]));

export default function SettingsPage() {
  useTitle("Pengaturan Profil");
  const { data, error, reload } = useApi(getMyProfile, []);

  return (
    <div className="pf-page">
      <Navbar active="profil" />
      {data ? <Settings initial={data} /> : <PageState error={error} onRetry={reload} />}
      <Footer className="pf-footer" />
    </div>
  );
}

function Settings({ initial }) {
  const [profile, setProfile] = useState(initial); // versi yang tersimpan di server
  const [form, setForm] = useState(() => pick(initial));

  const saved = (p) => {
    setProfile(p);
    setMe(p);
    updateSessionUser({ username: p.username });
  };

  // Pratinjau memakai isi form yang belum disimpan.
  const preview = { ...profile, ...form };

  return (
    <main className={`pf-shell pf-settings accent-${form.accent}`}>
      <header className="pf-settings-head">
        <div>
          <h1 className="pf-title">Pengaturan profil</h1>
          <p className="pf-sub">Atur tampilan profilmu dan keamanan akun.</p>
        </div>
        <Link to={"/u/" + encodeURIComponent(profile.username)} className="pf-btn">
          Lihat profil
        </Link>
      </header>

      <section className="pf-card pf-preview" aria-label="Pratinjau profil">
        <Banner user={preview} className="pf-preview-banner" />
        <div className="pf-preview-body">
          <Avatar user={preview} size={72} ring />
          <div>
            <strong className="pf-preview-name">{form.display_name.trim() || form.username}</strong>
            <span className="pf-handle">@{form.username}</span>
          </div>
        </div>
      </section>

      <div className="pf-settings-grid">
        <div className="pf-col">
          <ProfileForm profile={profile} form={form} setForm={setForm} onSaved={saved} />
        </div>
        <div className="pf-col">
          <MediaCard kind="avatar" profile={profile} onSaved={saved} />
          <MediaCard kind="banner" profile={profile} onSaved={saved} />
          <PasswordCard email={profile.email} />
        </div>
      </div>
    </main>
  );
}

/* ---------- Info profil + tampilan ---------- */
function ProfileForm({ profile, form, setForm, onSaved }) {
  const [status, setStatus] = useState({ busy: false, error: "", ok: "" });
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setStatus((s) => ({ ...s, ok: "" }));
  };
  const choose = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setStatus((s) => ({ ...s, ok: "" }));
  };

  const base = pick(profile);
  const changes = Object.fromEntries(FIELDS.filter((k) => form[k] !== base[k]).map((k) => [k, form[k]]));
  const dirty = Object.keys(changes).length > 0;
  const usernameError =
    form.username !== base.username && !USERNAME_RE.test(form.username.trim())
      ? "3-30 karakter: huruf, angka, titik, garis bawah, atau strip."
      : "";

  const submit = async (e) => {
    e.preventDefault();
    if (!dirty || usernameError) return;
    setStatus({ busy: true, error: "", ok: "" });
    try {
      const p = await updateProfile(changes);
      onSaved(p);
      setForm(pick(p));
      setStatus({ busy: false, error: "", ok: "Profil tersimpan." });
    } catch (err) {
      setStatus({ busy: false, error: err.message, ok: "" });
    }
  };

  return (
    <form className="pf-card pf-form" onSubmit={submit} aria-label="Info profil">
      <div className="pf-card-head">
        <h2 className="pf-card-title">Info profil</h2>
      </div>

      <Field label="Nama tampilan" hint="Opsional. Ditampilkan di profil dan daftar teman." count={form.display_name.length} max={LIMITS.display_name}>
        <input value={form.display_name} onChange={set("display_name")} maxLength={LIMITS.display_name} placeholder={profile.username} />
      </Field>

      <Field label="Username" hint={usernameError || "Dipakai di alamat profil: /u/" + (form.username.trim() || "...")} error={!!usernameError}>
        <div className="pf-input-prefix">
          <span>@</span>
          <input value={form.username} onChange={set("username")} maxLength={30} autoComplete="username" spellCheck={false} required />
        </div>
      </Field>

      <Field label="Bio" count={form.bio.length} max={LIMITS.bio}>
        <textarea value={form.bio} onChange={set("bio")} maxLength={LIMITS.bio} rows={3} placeholder="Ceritakan sedikit tentang dirimu ..." />
      </Field>

      <Field label="Lokasi" count={form.location.length} max={LIMITS.location}>
        <input value={form.location} onChange={set("location")} maxLength={LIMITS.location} placeholder="mis. Bandung" />
      </Field>

      <fieldset className="pf-field">
        <legend>Banner bawaan</legend>
        <p className="pf-hint">{profile.banner_url ? "Dipakai bila gambar banner dihapus." : "Pilih latar banner profilmu, atau unggah gambar sendiri."}</p>
        <div className="pf-swatches">
          {BANNERS.map((b) => (
            <button
              key={b.key}
              type="button"
              className={`pf-swatch banner-${b.key}` + (form.banner_preset === b.key ? " is-active" : "")}
              aria-pressed={form.banner_preset === b.key}
              onClick={() => choose("banner_preset", b.key)}
            >
              <span>{b.label}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="pf-field">
        <legend>Warna aksen</legend>
        <div className="pf-accents">
          {ACCENTS.map((a) => (
            <button
              key={a.key}
              type="button"
              className={`pf-accent accent-${a.key}` + (form.accent === a.key ? " is-active" : "")}
              aria-pressed={form.accent === a.key}
              aria-label={a.label}
              title={a.label}
              onClick={() => choose("accent", a.key)}
            />
          ))}
        </div>
      </fieldset>

      <div className="pf-form-foot">
        <p className={"pf-status" + (status.error ? " is-error" : "")} role="status" aria-live="polite">
          {status.error || status.ok || (dirty ? "Ada perubahan yang belum disimpan." : "")}
        </p>
        {dirty && (
          <button type="button" className="pf-btn" disabled={status.busy} onClick={() => setForm(base)}>
            Batal
          </button>
        )}
        <button type="submit" className="pf-btn is-accent" disabled={!dirty || !!usernameError || status.busy}>
          {status.busy ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </form>
  );
}

function Field({ label, hint, count, max, error, children }) {
  return (
    <label className="pf-field">
      <span className="pf-label">
        {label}
        {max != null && (
          <span className={"pf-count" + (count > max * 0.9 ? " is-near" : "")}>
            {count}/{max}
          </span>
        )}
      </span>
      {children}
      {hint && <span className={"pf-hint" + (error ? " is-error" : "")}>{hint}</span>}
    </label>
  );
}

/* ---------- Avatar / banner ---------- */
function MediaCard({ kind, profile, onSaved }) {
  const isBanner = kind === "banner";
  const inputRef = useRef(null);
  const [pending, setPending] = useState(null); // { file, url, focus }
  const [status, setStatus] = useState({ busy: false, error: "" });
  const current = isBanner ? profile.banner_url : profile.avatar_url;

  // URL pratinjau dilepas saat diganti/dibatalkan (bukan saat slider digeser).
  const pendingUrl = pending?.url;
  useEffect(() => () => pendingUrl && URL.revokeObjectURL(pendingUrl), [pendingUrl]);

  const onPick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus({ busy: false, error: "Pilih file gambar (PNG, JPG, atau WebP)." });
      return;
    }
    setStatus({ busy: false, error: "" });
    setPending({ file, url: URL.createObjectURL(file), focus: 50 });
  };

  const save = async () => {
    setStatus({ busy: true, error: "" });
    try {
      const blob = await prepareImage(pending.file, kind, pending.focus / 100);
      onSaved(await uploadMedia(kind, blob));
      setPending(null);
      setStatus({ busy: false, error: "" });
    } catch (err) {
      setStatus({ busy: false, error: err.message });
    }
  };

  const remove = async () => {
    setStatus({ busy: true, error: "" });
    try {
      onSaved(await deleteMedia(kind));
      setStatus({ busy: false, error: "" });
    } catch (err) {
      setStatus({ busy: false, error: err.message });
    }
  };

  return (
    <section className="pf-card" aria-label={isBanner ? "Gambar banner" : "Foto profil"}>
      <div className="pf-card-head">
        <h2 className="pf-card-title">{isBanner ? "Gambar banner" : "Foto profil"}</h2>
        <span className="pf-muted">{isBanner ? "Rasio 3:1 · 1500×500" : "Persegi · 256×256"}</span>
      </div>

      {pending ? (
        <div className="pf-media-edit">
          <div className={isBanner ? "pf-crop-banner" : "pf-crop-avatar"}>
            <img src={pending.url} alt="Pratinjau gambar baru" style={{ objectPosition: `50% ${pending.focus}%` }} />
          </div>
          <label className="pf-range">
            <span>Geser posisi vertikal</span>
            <input
              type="range"
              min="0"
              max="100"
              value={pending.focus}
              onChange={(e) => setPending((p) => ({ ...p, focus: Number(e.target.value) }))}
            />
          </label>
          <div className="pf-media-actions">
            <button type="button" className="pf-btn" disabled={status.busy} onClick={() => setPending(null)}>
              Batal
            </button>
            <button type="button" className="pf-btn is-accent" disabled={status.busy} onClick={save}>
              {status.busy ? "Mengunggah..." : "Simpan gambar"}
            </button>
          </div>
        </div>
      ) : (
        <div className="pf-media-row">
          {isBanner ? <Banner user={profile} className="pf-media-thumb" /> : <Avatar user={profile} size={64} />}
          <div className="pf-media-actions">
            <button type="button" className="pf-btn is-accent" disabled={status.busy} onClick={() => inputRef.current.click()}>
              {current ? "Ganti" : "Unggah"}
            </button>
            {current && (
              <button type="button" className="pf-btn" disabled={status.busy} onClick={remove}>
                Hapus
              </button>
            )}
          </div>
        </div>
      )}

      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onPick} />
      {status.error && (
        <p className="pf-status is-error" role="alert">
          {status.error}
        </p>
      )}
    </section>
  );
}

/* ---------- Keamanan ---------- */
function PasswordCard({ email }) {
  const empty = { current: "", next: "", confirm: "" };
  const [f, setF] = useState(empty);
  const [status, setStatus] = useState({ busy: false, error: "", ok: "" });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const mismatch = f.confirm !== "" && f.next !== f.confirm;
  const valid = f.current && f.next.length >= 8 && f.next.length <= 72 && f.next === f.confirm;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setStatus({ busy: true, error: "", ok: "" });
    try {
      await changePassword(f.current, f.next);
      setF(empty);
      setStatus({ busy: false, error: "", ok: "Sandi berhasil diganti." });
    } catch (err) {
      setStatus({ busy: false, error: err.message, ok: "" });
    }
  };

  return (
    <form className="pf-card pf-form" onSubmit={submit} aria-label="Keamanan akun">
      <div className="pf-card-head">
        <h2 className="pf-card-title">Keamanan</h2>
      </div>
      <label className="pf-field">
        <span className="pf-label">Email</span>
        <input value={email} readOnly disabled autoComplete="email" />
      </label>
      <label className="pf-field">
        <span className="pf-label">Sandi saat ini</span>
        <input type="password" value={f.current} onChange={set("current")} autoComplete="current-password" />
      </label>
      <label className="pf-field">
        <span className="pf-label">Sandi baru</span>
        <input type="password" value={f.next} onChange={set("next")} minLength={8} maxLength={72} autoComplete="new-password" />
        <span className="pf-hint">8-72 karakter.</span>
      </label>
      <label className="pf-field">
        <span className="pf-label">Ulangi sandi baru</span>
        <input type="password" value={f.confirm} onChange={set("confirm")} autoComplete="new-password" />
        {mismatch && <span className="pf-hint is-error">Sandi tidak sama.</span>}
      </label>
      <div className="pf-form-foot">
        <p className={"pf-status" + (status.error ? " is-error" : "")} role="status" aria-live="polite">
          {status.error || status.ok}
        </p>
        <button type="submit" className="pf-btn is-accent" disabled={!valid || status.busy}>
          {status.busy ? "Menyimpan..." : "Ganti sandi"}
        </button>
      </div>
    </form>
  );
}

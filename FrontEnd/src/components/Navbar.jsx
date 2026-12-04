import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { clearSession, getMap, getSession } from "../lib/api.js";
import { loadMe, onMeChange, resetMe } from "../lib/me.js";
import { useApi } from "../lib/useApi.js";
import Avatar from "./Avatar.jsx";
import "./Navbar.css";

const TABS = [
  { key: "home", label: "Beranda", to: "/dashboard" },
  { key: "modul", label: "Modul & Materi", to: "/modul" },
  { key: "quest", label: "Quest & Latihan", to: "/quest" },
  { key: "kompetisi", label: "Kompetisi", to: "/kompetisi" },
];

/* Indeks pencarian: modul (dan kuisnya) dari peta belajar. Judul modul jarang berubah,
   jadi dimuat sekali per sesi halaman dan dipakai bersama semua Navbar. */
let indexPromise = null;
function loadIndex() {
  indexPromise ??= getMap().then((levels) =>
    levels
      .flatMap((l) => l.stages)
      .flatMap((st) => [
        {
          key: "m-" + st.slug,
          title: st.title,
          sub: `Modul ${st.module_number}${st.state === "locked" ? " • terkunci" : ""}`,
          to: "/modul/" + st.slug,
        },
        {
          key: "k-" + st.slug,
          title: "Kuis " + st.title,
          sub: "Kuis • Modul " + st.module_number,
          to: `/modul/${st.slug}/kuis`,
        },
      ]),
  ).catch((err) => {
    indexPromise = null; // coba lagi di pemanggilan berikutnya
    throw err;
  });
  return indexPromise;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function Highlight({ text, query }) {
  const q = query.trim();
  if (!q) return text;
  const parts = text.split(new RegExp("(" + escapeRe(q) + ")", "ig"));
  return parts.map((p, i) =>
    p.toLowerCase() === q.toLowerCase() ? <mark key={i}>{p}</mark> : p
  );
}

function search(index, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return index.filter((it) => it.title.toLowerCase().includes(q))
    .sort((a, b) => {
      // judul yang diawali kata kunci tampil lebih dulu
      const sa = a.title.toLowerCase().startsWith(q) ? 0 : 1;
      const sb = b.title.toLowerCase().startsWith(q) ? 0 : 1;
      return sa - sb;
    })
    .slice(0, 6);
}

/* Menu akun di kanan Navbar: avatar -> Profil saya, Teman, Pengaturan, Keluar. */
function AccountMenu({ active, onLogout }) {
  const [open, setOpen] = useState(false);
  const [me, setMeState] = useState(null);
  const ref = useRef(null);
  const session = getSession()?.user;

  useEffect(() => {
    let alive = true;
    loadMe().then((p) => alive && setMeState(p), () => {});
    const off = onMeChange((p) => setMeState(p));
    return () => {
      alive = false;
      off();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const user = me ?? session ?? {};
  const requests = me?.friend_requests ?? 0;
  const profilePath = "/u/" + encodeURIComponent(user.username ?? "");

  return (
    <div className="nv-account" ref={ref}>
      <button
        type="button"
        className={"nv-account-btn" + (active === "profil" || active === "teman" ? " is-active" : "")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={"Menu akun" + (requests ? `, ${requests} permintaan pertemanan` : "")}
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar user={user} size={28} />
        {requests > 0 && <span className="nv-dot" aria-hidden="true" />}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="nv-menu" role="menu">
          <div className="nv-menu-head">
            <b>{user.display_name || user.username}</b>
            <small>@{user.username}</small>
          </div>
          <Link role="menuitem" to={profilePath} className="nv-menu-item" onClick={() => setOpen(false)}>
            Profil saya
          </Link>
          <Link role="menuitem" to="/teman" className="nv-menu-item" onClick={() => setOpen(false)}>
            Teman
            {requests > 0 && <span className="nv-menu-count">{requests}</span>}
          </Link>
          <Link role="menuitem" to="/pengaturan" className="nv-menu-item" onClick={() => setOpen(false)}>
            Pengaturan profil
          </Link>
          <button role="menuitem" type="button" className="nv-menu-item is-danger" onClick={onLogout}>
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}

/* active: "home" | "modul" | "quest" | "kompetisi" | "profil" | "teman"
   Halaman yang dibuka lewat redirect tab lain membawa state.navTab (mis. tab "Quest & Latihan"
   mengarah ke kuis modul yang belum lulus); tab itulah yang disorot, bukan default halaman. */
export default function Navbar({ active: pageTab }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const active = TABS.some((t) => t.key === state?.navTab) ? state.navTab : pageTab;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const wrapRef = useRef(null);
  const { data: index } = useApi(loadIndex, []);

  const results = search(index ?? [], query);
  const showList = open && query.trim() !== "";

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const logout = () => {
    clearSession();
    indexPromise = null;
    resetMe();
    navigate("/login", { replace: true });
  };

  const go = (item) => {
    navigate(item.to);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setOpen(true);
      setCursor((c) => (c + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setCursor((c) => (c - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && showList && results[cursor]) {
      e.preventDefault();
      go(results[cursor]);
    }
  };

  return (
    <header className="nv">
      <div className="nv-inner">
        <Link to="/dashboard" className="nv-brand">
          <img className="nv-logo" src="/pyventure.png" alt="" />
          PyVenture
        </Link>

        <nav className="nv-tabs" aria-label="Menu utama">
          {TABS.map((t) => (
            <Link
              key={t.key}
              to={t.to}
              className={"nv-tab" + (active === t.key ? " is-active" : "")}
              aria-current={active === t.key ? "page" : undefined}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        <div className="nv-search-wrap" ref={wrapRef}>
          <label className="nv-search">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              type="search"
              placeholder="Cari modul atau kuis ..."
              aria-label="Cari"
              role="combobox"
              aria-expanded={showList}
              aria-controls="nv-results"
              aria-autocomplete="list"
              aria-activedescendant={showList && results[cursor] ? "nv-opt-" + cursor : undefined}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                setCursor(0);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              autoComplete="off"
            />
          </label>

          {showList && (
            <ul className="nv-results" id="nv-results" role="listbox" aria-label="Hasil pencarian">
              {results.length === 0 ? (
                <li className="nv-empty" role="presentation">
                  Tidak ada hasil untuk “{query.trim()}”.
                </li>
              ) : (
                results.map((r, i) => (
                  <li
                    key={r.key}
                    id={"nv-opt-" + i}
                    role="option"
                    aria-selected={i === cursor}
                    className={"nv-result" + (i === cursor ? " is-active" : "")}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => go(r)}
                  >
                    <span className="nv-result-title">
                      <Highlight text={r.title} query={query} />
                    </span>
                    <span className="nv-result-sub">{r.sub}</span>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        <AccountMenu active={active} onLogout={logout} />
      </div>
    </header>
  );
}
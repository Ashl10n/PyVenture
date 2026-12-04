import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import PageState from "../components/PageState.jsx";
import Avatar from "../components/Avatar.jsx";
import FriendButton from "../components/FriendButton.jsx";
import { getFriends, getMyProfile, searchUsers } from "../lib/api.js";
import { setMe } from "../lib/me.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./profile.css";

const fmt = (n) => n.toLocaleString("id-ID");

const TABS = [
  { key: "teman", label: "Teman" },
  { key: "masuk", label: "Permintaan" },
  { key: "terkirim", label: "Terkirim" },
  { key: "cari", label: "Cari teman" },
];

export default function FriendsPage() {
  useTitle("Teman");
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "teman";
  const setTab = (key) => setParams(key === "teman" ? {} : { tab: key }, { replace: true });

  const { data, error, reload } = useApi(() => Promise.all([getFriends(), getMyProfile().then((p) => (setMe(p), p))]), []);

  return (
    <div className="pf-page">
      <Navbar active="teman" />
      <main className="pf-shell">
        <header className="pf-card pf-fr-head">
          <div>
            <h1 className="pf-title">Teman</h1>
            <p className="pf-sub">Tambah teman, lihat progres mereka, dan bersaing di papan peringkat teman.</p>
          </div>
          <nav className="pf-tabs" aria-label="Bagian teman">
            {TABS.map((t) => {
              const n = data && { teman: data[0].friends.length, masuk: data[0].incoming.length, terkirim: data[0].outgoing.length }[t.key];
              return (
                <button
                  key={t.key}
                  type="button"
                  className={"pf-tab" + (tab === t.key ? " is-active" : "")}
                  aria-current={tab === t.key ? "page" : undefined}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                  {n > 0 && <span className={"pf-tab-count" + (t.key === "masuk" ? " is-hot" : "")}>{n}</span>}
                </button>
              );
            })}
          </nav>
        </header>

        {tab === "cari" ? (
          <SearchPanel onChange={reload} />
        ) : data ? (
          <ListPanel tab={tab} lists={data[0]} me={data[1]} onChange={reload} goSearch={() => setTab("cari")} />
        ) : (
          <PageState error={error} onRetry={reload} />
        )}
      </main>
      <Footer className="pf-footer" />
    </div>
  );
}

function UserRow({ user, rank, isMe, onChange }) {
  return (
    <li className={"pf-row" + (isMe ? " is-me" : "")}>
      {rank != null && <span className="pf-row-rank">{rank}</span>}
      <Link to={"/u/" + encodeURIComponent(user.username)} className="pf-row-user">
        <Avatar user={user} size={38} />
        <span className="pf-row-name">
          <b>
            {user.display_name || user.username}
            {isMe && <span className="pf-you">kamu</span>}
          </b>
          <small>
            @{user.username} · Lv {user.level} {user.level_name}
          </small>
        </span>
      </Link>
      <span className="pf-row-xp">{fmt(user.xp)} EXP</span>
      {!isMe && (
        <FriendButton username={user.username} relation={user.relation} onChange={onChange} compact />
      )}
    </li>
  );
}

function ListPanel({ tab, lists, me, onChange, goSearch }) {
  if (tab === "masuk" || tab === "terkirim") {
    const items = tab === "masuk" ? lists.incoming : lists.outgoing;
    return (
      <section className="pf-card" aria-label={tab === "masuk" ? "Permintaan masuk" : "Permintaan terkirim"}>
        {items.length === 0 ? (
          <p className="pf-empty">
            {tab === "masuk" ? "Tidak ada permintaan pertemanan baru." : "Kamu belum mengirim permintaan pertemanan."}
          </p>
        ) : (
          <ul className="pf-list">
            {items.map((u) => (
              <UserRow key={u.username} user={u} onChange={onChange} />
            ))}
          </ul>
        )}
      </section>
    );
  }

  // Papan peringkat teman: teman + aku sendiri, urut EXP.
  const meRow = { ...me, relation: "self", level: me.level, level_name: me.level_name };
  const board = [...lists.friends, meRow].sort((a, b) => b.xp - a.xp || a.username.localeCompare(b.username));

  return (
    <section className="pf-card" aria-label="Daftar teman">
      <div className="pf-card-head">
        <h2 className="pf-card-title">Papan peringkat teman</h2>
        <span className="pf-pill">{lists.friends.length} teman</span>
      </div>
      {lists.friends.length === 0 ? (
        <div className="pf-empty-cta">
          <p className="pf-empty">Belum ada teman. Cari teman sekelasmu lewat username, lalu saling pantau progres.</p>
          <button type="button" className="pf-btn is-accent" onClick={goSearch}>
            Cari teman
          </button>
        </div>
      ) : (
        <ul className="pf-list">
          {board.map((u, i) => (
            <UserRow key={u.username} user={u} rank={i + 1} isMe={u.relation === "self"} onChange={onChange} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SearchPanel({ onChange }) {
  const [q, setQ] = useState("");
  const [state, setState] = useState({ q: "", items: [], error: null });
  const query = q.trim();

  useEffect(() => {
    if (query.length < 2) return;
    let alive = true;
    const t = setTimeout(() => {
      searchUsers(query).then(
        (items) => alive && setState({ q: query, items, error: null }),
        (error) => alive && setState({ q: query, items: [], error }),
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query]);

  const done = state.q === query;
  // Status tombol berubah langsung di daftar, dan daftar teman dimuat ulang.
  const changed = (username, relation) => {
    setState((s) => ({ ...s, items: s.items.map((u) => (u.username === username ? { ...u, relation } : u)) }));
    onChange();
  };

  return (
    <section className="pf-card" aria-label="Cari teman">
      <label className="pf-search">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          type="search"
          placeholder="Cari username atau nama ..."
          aria-label="Cari user"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
          maxLength={40}
        />
      </label>

      {query.length < 2 ? (
        <p className="pf-empty">Ketik minimal 2 huruf.</p>
      ) : !done ? (
        <p className="pf-empty" role="status">Mencari...</p>
      ) : state.error ? (
        <p className="pf-empty is-error" role="alert">{state.error.message}</p>
      ) : state.items.length === 0 ? (
        <p className="pf-empty">Tidak ada user dengan nama “{query}”.</p>
      ) : (
        <ul className="pf-list">
          {state.items.map((u) => (
            <UserRow key={u.username} user={u} onChange={(rel) => changed(u.username, rel)} />
          ))}
        </ul>
      )}
    </section>
  );
}

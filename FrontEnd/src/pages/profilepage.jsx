import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import PageState from "../components/PageState.jsx";
import Avatar, { Banner } from "../components/Avatar.jsx";
import FriendButton from "../components/FriendButton.jsx";
import { getUser } from "../lib/api.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./profile.css";

const fmt = (n) => n.toLocaleString("id-ID");
const joined = (iso) => new Date(iso).toLocaleDateString("id-ID", { month: "long", year: "numeric" });

const BADGE_TONE = { module: "blue", achievement: "copper", endgame: "steel" };

export default function ProfilePage() {
  const { username } = useParams();
  const { data, error, reload } = useApi(() => getUser(username), [username]);
  useTitle(data ? data.display_name || data.username : "Profil");

  return (
    <div className="pf-page">
      <Navbar active={data?.relation === "self" ? "profil" : undefined} />
      {data ? (
        <Profile key={data.id} p={data} onRelation={reload} />
      ) : (
        <PageState error={error} onRetry={reload} backTo="/teman" backLabel="Ke halaman Teman" />
      )}
      <Footer className="pf-footer" />
    </div>
  );
}

function Profile({ p, onRelation }) {
  const self = p.relation === "self";
  const stats = [
    { label: "Level", value: p.level, note: p.level_name },
    { label: "Total EXP", value: fmt(p.xp), note: "Tantangan, kuis & kompetisi" },
    { label: "Peringkat", value: p.rank ? "#" + p.rank : "—", note: p.rank ? fmt(p.score) + " skor" : "Belum ada skor" },
    { label: "Tantangan", value: p.exercises_solved, note: "Selesai" },
    { label: "Badge", value: p.badges_total, note: "Dikoleksi" },
  ];

  return (
    <main className={`pf-shell accent-${p.accent}`}>
      <section className="pf-card pf-hero" aria-label="Profil">
        <Banner user={p} className="pf-hero-banner" />
        <div className="pf-hero-body">
          <Avatar user={p} size={112} ring className="pf-hero-avatar" />
          <div className="pf-hero-id">
            <h1 className="pf-name">{p.display_name || p.username}</h1>
            <p className="pf-handle">@{p.username}</p>
          </div>
          <div className="pf-hero-actions">
            {self ? (
              <Link to="/pengaturan" className="pf-btn is-accent">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 20h4L19 9l-4-4L4 16z" />
                </svg>
                Edit profil
              </Link>
            ) : (
              <FriendButton username={p.username} relation={p.relation} onChange={onRelation} />
            )}
          </div>
        </div>

        {p.bio && <p className="pf-bio">{p.bio}</p>}

        <ul className="pf-meta">
          {p.location && (
            <li>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              {p.location}
            </li>
          )}
          <li>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="4" y="5" width="16" height="15" rx="2" />
              <path d="M4 10h16M9 3v4M15 3v4" />
            </svg>
            Bergabung {joined(p.joined_at)}
          </li>
          <li>
            {self ? (
              <Link to="/teman">
                <b>{p.friends_count}</b> teman
              </Link>
            ) : (
              <>
                <b>{p.friends_count}</b> teman
              </>
            )}
          </li>
          {p.relation === "incoming" && <li className="pf-meta-note">Ingin berteman denganmu</li>}
        </ul>
      </section>

      <section className="pf-stats" aria-label="Statistik">
        {stats.map((s) => (
          <div className="pf-stat" key={s.label}>
            <span className="pf-stat-label">{s.label}</span>
            <strong>{s.value}</strong>
            <span className="pf-stat-note">{s.note}</span>
          </div>
        ))}
      </section>

      <section className="pf-card" aria-label="Badge">
        <div className="pf-card-head">
          <h2 className="pf-card-title">Badge</h2>
          <span className="pf-pill">{p.badges.length} didapat</span>
        </div>
        {p.badges.length === 0 ? (
          <p className="pf-empty">
            {self ? "Belum ada badge. Selesaikan modul pertama untuk membuka badge pertamamu." : "Belum ada badge."}
          </p>
        ) : (
          <ul className="pf-badges">
            {p.badges.map((b) => (
              <li className={"pf-badge tone-" + (BADGE_TONE[b.category] ?? "blue")} key={b.code} title={b.description}>
                <span className="pf-badge-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
                  </svg>
                </span>
                <span className="pf-badge-text">
                  <strong>{b.name}</strong>
                  <small>{new Date(b.earned_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

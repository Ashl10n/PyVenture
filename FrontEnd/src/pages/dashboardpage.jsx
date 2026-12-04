import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import { getLeaderboard, getProgress } from "../lib/api.js";
import { useApi } from "../lib/useApi.js";
import "./dashboardpage.css";
import Footer from "../components/Footer.jsx";
import { useTitle } from "../lib/useTitle.js";

const initials = (name) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const fmt = (n) => n.toLocaleString("id-ID");

// Tampilan badge per kategori (ikon & warna)
const BADGE_LOOK = {
  module: { icon: "code", tone: "blue" },
  achievement: { icon: "star", tone: "copper" },
  endgame: { icon: "trophy", tone: "steel" },
};

/* ---------- Ikon ---------- */
const PATHS = {
  flag: <><path d="M5 21V4" /><path d="M5 4h12l-2 4 2 4H5" /></>,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  flame: <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" /></>,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14" />,
  star: <path d="M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6z" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  play: <path d="M7 4l13 8-13 8z" />,
};

const Icon = ({ name, size = 14, solid = false }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={solid ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {PATHS[name]}
  </svg>
);

/* ---------- Halaman ---------- */
export default function DashboardPage() {
  useTitle("Dashboard");
  const { data, error, reload } = useApi(() => Promise.all([getProgress(), getLeaderboard()]), []);

  return (
    <div className="dash-page">
      <Navbar active="home" />
      {data ? (
        <Dashboard progress={data[0]} board={data[1]} />
      ) : (
        <PageState error={error} onRetry={reload} />
      )}
      <Footer className="dash-footer" />
    </div>
  );
}

function Dashboard({ progress: p, board }) {
  const span = p.next_level_xp ? p.next_level_xp - p.level_start_xp : 1;
  const pct = p.next_level_xp ? Math.round(((p.total_xp - p.level_start_xp) / span) * 100) : 100;
  const earned = p.badges.filter((b) => b.earned_at);

  const stats = [
    { label: "Total EXP", value: fmt(p.total_xp), note: "Dari tantangan, kuis & kompetisi", icon: "bolt" },
    { label: "Skor", value: fmt(p.total_xp * 10), note: "Leaderboard", icon: "trophy", hot: true },
    { label: "Tantangan", value: p.exercises_solved, note: "Selesai", icon: "target" },
    { label: "Modul", value: p.stages_completed, note: `/ ${p.stages_total} Modul`, icon: "check" },
  ];

  // Podium tampil berurutan peringkat 2, 1, 3
  const top = board.entries;
  const podium = [top[1], top[0], top[2]].filter(Boolean);
  const ranking = top.slice(3);
  if (board.me && !top.some((e) => e.is_me)) ranking.push(board.me);

  return (
    <div className="dash-shell">
      {/* ---------- Banner quest ---------- */}
      <section className="dash-quest" aria-label="Quest aktif">
        <span className="dash-quest-icon">
          <Icon name="flag" size={15} />
        </span>
        <div className="dash-quest-text">
          <p className="dash-quest-top">
            <span className="dash-quest-tag">Expedition Quest</span>
            <span className="dash-quest-mod">{p.current_stage_title || "Semua modul selesai"}</span>
          </p>
          <strong>{p.current_stage ? "Lanjutkan Quest:" : "Selamat, kamu sudah menamatkan PyVenture!"}</strong>
        </div>
        <Link to={p.current_stage ? "/quest" : "/modul"} className="dash-btn-peach">
          {p.current_stage ? "Mulai Eksekusi" : "Lihat Modul"} <Icon name="play" size={9} solid />
        </Link>
      </section>

      <div className="dash-grid">
        {/* ---------- Kolom kiri ---------- */}
        <div className="dash-col">
          <section className="dash-card" aria-label="Profil">
            <div className="dash-profile-head">
              <h2 className="dash-profile-name">
                <Link to={"/u/" + encodeURIComponent(p.username)} className="dash-user-link">
                  {p.username}
                </Link>
              </h2>
              <span className="dash-profile-xp">
                {p.next_level_xp ? `${pct}% • ${p.total_xp} / ${p.next_level_xp} EXP` : `${p.total_xp} EXP • Level maksimal`}
              </span>
            </div>
            <p className="dash-level">
              Level {p.level} • {p.level_name}
            </p>
            <div
              className="dash-progress"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label="Progres menuju level berikutnya"
            >
              <span style={{ width: pct + "%" }} />
            </div>

            <div className="dash-stats">
              {stats.map((s) => (
                <div className={"dash-stat" + (s.hot ? " is-hot" : "")} key={s.label}>
                  <div className="dash-stat-top">
                    <span className="dash-stat-label">{s.label}</span>
                    <Icon name={s.icon} size={11} />
                  </div>
                  <strong>{s.value}</strong>
                  <span className="dash-stat-note">{s.note}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="dash-card is-blue dash-badges-card" aria-label="Badges">
            <div className="dash-card-head">
              <h2 className="dash-card-title">
                <Icon name="shield" size={14} /> Badges
                <span className="dash-muted">• Pencapaian</span>
              </h2>
              <span className="dash-pill">
                {earned.length} / {p.badges.length} Dikoleksi
              </span>
            </div>

            <div className="dash-badges">
              {p.badges.map((b) => {
                const look = BADGE_LOOK[b.category] ?? BADGE_LOOK.module;
                return (
                  <article className={"dash-badge" + (b.earned_at ? "" : " is-locked")} key={b.code} title={b.description}>
                    <div className="dash-badge-top">
                      <span className={"dash-badge-icon tone-" + (b.earned_at ? look.tone : "locked")}>
                        <Icon name={b.earned_at ? look.icon : "lock"} size={13} />
                      </span>
                    </div>
                    <strong>{b.name}</strong>
                    <span className="dash-badge-sub">{b.description}</span>
                    <div className="dash-badge-foot">
                      <span>{b.earned_at ? "Terbuka" : "Belum didapat"}</span>
                      {b.earned_at && <Icon name="check" size={11} />}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>

        {/* ---------- Kolom kanan: leaderboard ---------- */}
        <section className="dash-card dash-board" aria-label="Leaderboard">
          <div className="dash-card-head">
            <h2 className="dash-card-title">
              <span className="dash-trophy">
                <Icon name="trophy" size={14} />
              </span>{" "}
              Leaderboard
            </h2>
          </div>

          {top.length === 0 ? (
            <p className="dash-muted">Belum ada peserta yang mengumpulkan poin.</p>
          ) : (
            <div className="dash-podium">
              {podium.map((e) => (
                <div className={"dash-podium-item rank-" + e.rank} key={e.username}>
                  <strong>
                    <Link to={"/u/" + encodeURIComponent(e.username)} className="dash-user-link">
                      {e.username}
                    </Link>
                    {e.is_me && <span className="dash-sr"> (kamu)</span>}
                  </strong>
                  <span className="dash-podium-xp">{fmt(e.score)}</span>
                  <span className="dash-podium-rank">{e.rank}</span>
                  {e.rank === 1 && <span className="dash-podium-tag">Top Coder</span>}
                </div>
              ))}
            </div>
          )}

          <ol className="dash-rank-list">
            {ranking.map((e) => (
              <li className={e.is_me ? "is-me" : ""} key={e.username}>
                <span className="dash-rank-no">{e.is_me ? "#" + e.rank : e.rank}</span>
                <span className="dash-avatar">{e.is_me ? "" : initials(e.username)}</span>
                <span className="dash-rank-name">
                  <b>
                    <Link to={"/u/" + encodeURIComponent(e.username)} className="dash-user-link">
                      {e.username}
                    </Link>
                    {e.is_me && <span className="dash-sr"> (kamu)</span>}
                  </b>
                  <small>{e.badges} badge</small>
                </span>
                <span className="dash-rank-xp">{fmt(e.score)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

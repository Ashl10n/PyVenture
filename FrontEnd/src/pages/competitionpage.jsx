import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Countdown from "../components/Countdown.jsx";
import Navbar from "../components/Navbar.jsx";
import LiveStandings from "../components/LiveStandings.jsx";
import PageState from "../components/PageState.jsx";
import { getCompetitions, isAdmin, joinByCode, joinCompetition } from "../lib/api.js";
import { formatRupiah } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import "./competitionpage.css";
import Footer from "../components/Footer.jsx";
import { useTitle } from "../lib/useTitle.js";

const BookIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
    <path d="M4 19V5M9 8h6" />
  </svg>
);

const STATE_LABEL = { upcoming: "Segera Dimulai", running: "Sedang Berlangsung", finished: "Selesai", cancelled: "Dibatalkan" };

export default function CompetitionPage() {
  const navigate = useNavigate();
  const { data: list, error, reload } = useApi(getCompetitions, []);
  useTitle("Kompetisi");
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(null); // slug / "code" yang sedang diproses
  const [joinError, setJoinError] = useState("");
  const flash = useLocation().state?.flash; // mis. setelah kompetisi dihapus

  const join = async (key, action) => {
    setJoining(key);
    setJoinError("");
    try {
      const slug = await action();
      navigate("/kompetisi/" + slug);
    } catch (err) {
      setJoinError(err.message);
      setJoining(null);
    }
  };

  const submitCode = (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    join("code", async () => (await joinByCode(code)).slug);
  };

  return (
    <div className="comp-page">
      <Navbar active="kompetisi" />

      <main className="comp-main">
        {/* ---------- Hero ---------- */}
        <section className="comp-hero">
          <div className="comp-hero-text">
            <span className="comp-badge">
              <i /> Arena Kompetisi
            </span>
            <h1>Arena Kompetisi &amp; Turnamen Koding</h1>
            <p>
              Tantang kemampuan logika dan kecepatanmu. Setiap kompetisi punya papan peringkat sendiri,
              dan semua jawaban dinilai langsung oleh server.
            </p>
          </div>
          <div className="comp-hero-side">
            {isAdmin() && (
              <Link to="/kompetisi/baru" className="comp-new">
                + Kompetisi Baru
              </Link>
            )}
            <form className="comp-join" onSubmit={submitCode}>
              <label htmlFor="comp-code" className="comp-stat-label">
                Punya kode undangan?
              </label>
              <div className="comp-join-row">
                <input
                  id="comp-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="mis. KQ7M2XPA"
                  maxLength={12}
                  autoComplete="off"
                />
                <button type="submit" disabled={!code.trim() || joining === "code"}>
                  {joining === "code" ? "..." : "Gabung"}
                </button>
              </div>
            </form>
          </div>
        </section>

        {flash && (
          <p className="comp-flash" role="status">
            {flash}
          </p>
        )}

        {joinError && (
          <p className="comp-join-error" role="alert">
            {joinError}
          </p>
        )}

        {/* ---------- Daftar kompetisi ---------- */}
        {!list ? (
          <PageState error={error} onRetry={reload} />
        ) : list.length === 0 ? (
          <p className="comp-desc">{isAdmin() ? "Belum ada kompetisi. Buat yang pertama!" : "Belum ada kompetisi saat ini. Cek lagi nanti."}</p>
        ) : (
          list.map((c) => {
            const target = c.state === "upcoming" ? c.starts_at : c.state === "running" ? c.ends_at : null;
            const closed = c.state === "finished" || c.state === "cancelled";
            return (
              <article className="comp-card" key={c.slug} aria-label={c.title}>
                <div className="comp-card-main">
                  <div className="comp-tags">
                    <span className={"comp-live" + (closed ? " is-ended" : "")}>
                      <i /> {STATE_LABEL[c.state]}
                    </span>
                    {c.access === "private" && <span className="comp-private">Private</span>}
                  </div>

                  <h2 className="comp-name">{c.title}</h2>
                  <p className="comp-desc">{c.subtitle || c.description}</p>

                  <div className="comp-stats">
                    <div>
                      <span className="comp-stat-label">{c.state === "upcoming" ? "Dimulai Dalam" : c.state === "running" ? "Sisa Waktu" : "Status"}</span>
                      {closed ? (
                        <strong className="comp-timer">{STATE_LABEL[c.state]}</strong>
                      ) : (
                        // Saat hitung mundur habis (mulai / berakhir), muat ulang supaya status kartu ikut berubah.
                        <Countdown target={target} onEnd={reload} className="comp-timer" after={<> <small>JAM</small></>} />
                      )}
                    </div>
                    <div>
                      <span className="comp-stat-label">{c.prize_pool != null ? "Total Hadiah Pool" : "Hadiah"}</span>
                      <strong className="comp-prize">{c.prize_pool != null ? formatRupiah(c.prize_pool) : c.reward_note || "—"}</strong>
                      {c.prize_pool != null && c.reward_note && <span className="comp-prize-note">{c.reward_note}</span>}
                    </div>
                    <div>
                      <span className="comp-stat-label">Peserta</span>
                      <strong className="comp-prize">{c.participant_count.toLocaleString("id-ID")}</strong>
                      <span className="comp-prize-note">{c.problem_count} soal</span>
                    </div>
                  </div>

                  <div className="comp-actions">
                    {c.joined || closed ? (
                      <Link to={"/kompetisi/" + c.slug} className="comp-btn-amber">
                        {c.state === "finished" ? "Lihat Hasil Akhir" : c.state === "cancelled" ? "Lihat Detail" : "Masuk Arena"}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="comp-btn-amber"
                        disabled={joining === c.slug}
                        onClick={() => join(c.slug, async () => (await joinCompetition(c.slug), c.slug))}
                      >
                        {joining === c.slug ? "Mendaftar..." : "Ikuti Kompetisi"}
                      </button>
                    )}
                    <Link to={"/kompetisi/" + c.slug} className="comp-btn-ghost">
                      <BookIcon /> Lihat Soal &amp; Aturan
                    </Link>
                  </div>
                </div>

                <LiveStandings slug={c.slug} compact />
              </article>
            );
          })
        )}
      </main>

      <Footer className="comp-footer" />
    </div>
  );
}

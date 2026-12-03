import { useEffect, useState } from "react";
import { getCompetitionLeaderboard } from "../lib/api.js";
import "./LiveStandings.css";

/*
  Papan peringkat kompetisi: cukup nama + poin.
  - Berjalan: diperbarui otomatis tiap 15 detik (berhenti saat tab tidak terlihat).
  - Masa freeze (1 jam terakhir): papan dibekukan, tidak berubah sampai kompetisi selesai.
  - Selesai: dimuat ulang otomatis dan menampilkan hasil akhir yang asli + XP hadiah.
  refreshKey: ubah nilainya untuk memuat ulang (mis. setelah submit).
  compact: versi kartu di halaman Arena (podium + 3 baris berikutnya).
*/

const POLL_MS = 15000; // ruang kompetisi
const POLL_CARD_MS = 60000; // kartu di Arena (banyak kartu sekaligus -> lebih jarang)
const MAX_TIMEOUT = 2 ** 31 - 1;

const initialsOf = (name) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const fmt = (n) => n.toLocaleString("id-ID");
const timeOf = (iso) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

const TrophyIcon = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />
  </svg>
);

/* Kapan papan perlu dimuat ulang berikutnya (ms dari sekarang), atau null. */
function nextRefreshIn(board, poll) {
  const now = Date.now();
  switch (board.state) {
    case "running":
      if (board.frozen) return Date.parse(board.ends_at) - now + 1500; // tunggu hasil akhir
      return Math.min(poll, Date.parse(board.freeze_at) - now + 1000); // atau tepat saat freeze
    case "upcoming":
      return Math.max(poll, POLL_MS * 4);
    default:
      return null; // selesai: tidak berubah lagi
  }
}

export default function LiveStandings({ slug, refreshKey = 0, compact = false }) {
  const [board, setBoard] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    getCompetitionLeaderboard(slug).then(
      (b) => {
        if (!alive) return;
        setBoard(b);
        setError(null);
      },
      (e) => alive && setError(e),
    );
    return () => {
      alive = false;
    };
  }, [slug, refreshKey, tick]);

  // Jadwalkan pembaruan berikutnya; saat tab tersembunyi, tunggu sampai terlihat lagi.
  useEffect(() => {
    if (!board && !error) return;
    const poll = compact ? POLL_CARD_MS : POLL_MS;
    const wait = board ? nextRefreshIn(board, poll) : poll;
    if (wait == null) return;
    let onVisible = null;
    const id = setTimeout(() => {
      if (!document.hidden) {
        setTick((t) => t + 1);
        return;
      }
      onVisible = () => {
        if (!document.hidden) {
          document.removeEventListener("visibilitychange", onVisible);
          setTick((t) => t + 1);
        }
      };
      document.addEventListener("visibilitychange", onVisible);
    }, Math.min(MAX_TIMEOUT, Math.max(1000, wait)));
    return () => {
      clearTimeout(id);
      if (onVisible) document.removeEventListener("visibilitychange", onVisible);
    };
  }, [board, error, compact]);

  const entries = board?.entries ?? [];
  const me = board?.me ?? null;
  const final = board?.state === "finished";
  const frozen = !!board?.frozen;
  const live = board?.state === "running" && !frozen;

  const slots = [
    { place: 2, e: entries[1] },
    { place: 1, e: entries[0] },
    { place: 3, e: entries[2] },
  ];
  const rows = compact ? entries.slice(3, 6) : entries.slice(3);
  const meShown = me && (compact ? me.rank <= 6 && entries.some((e) => e.is_me) : entries.some((e) => e.is_me));

  return (
    <section className={"ls" + (compact ? " is-compact" : "")} aria-label="Papan peringkat">
      <div className="ls-head">
        <h2 className="ls-title">
          <TrophyIcon /> {final ? "Hasil Akhir" : "Live Standings"}
        </h2>
        {final ? (
          <span className="ls-tag is-final">Final</span>
        ) : frozen ? (
          <span className="ls-tag is-frozen">❄ Dibekukan</span>
        ) : live ? (
          <span className="ls-live">
            <i /> Live
          </span>
        ) : (
          <span className="ls-tag">Belum mulai</span>
        )}
      </div>

      {frozen && !compact && (
        <p className="ls-banner">
          Papan dibekukan sejak {timeOf(board.freeze_at)}. Hasil asli diumumkan setelah kompetisi selesai ({timeOf(board.ends_at)}).
        </p>
      )}

      {!board && error ? (
        <p className="ls-empty">{error.message}</p>
      ) : !board ? (
        <p className="ls-empty">Memuat peringkat…</p>
      ) : entries.length === 0 ? (
        <p className="ls-empty">Belum ada peserta. Jadilah yang pertama ikut!</p>
      ) : (
        <>
          <div className="ls-podium">
            {slots.map(({ place, e }) => (
              <div className={"ls-slot rank-" + place + (e?.is_me ? " is-me" : "")} key={place}>
                {place === 1 && (
                  <span className="ls-crown">
                    <TrophyIcon size={14} />
                  </span>
                )}
                {e ? (
                  <>
                    <span className="ls-avatar">
                      {initialsOf(e.username)}
                      <b className="ls-badge">{e.rank}</b>
                    </span>
                    <strong className="ls-name">{e.username}</strong>
                    <span className="ls-pts">{fmt(e.score)} pts</span>
                    {final && e.prize_xp > 0 && <span className="ls-prize">+{fmt(e.prize_xp)} XP</span>}
                  </>
                ) : (
                  <span className="ls-avatar is-empty">—</span>
                )}
                <span className="ls-block" aria-hidden="true" />
              </div>
            ))}
          </div>

          {rows.length > 0 && (
            <ol className={"ls-rows" + (compact ? "" : " is-scroll")}>
              {rows.map((e) => (
                <li key={e.username} className={e.is_me ? "is-me" : ""}>
                  <span className="ls-rank">#{e.rank}</span>
                  <span className="ls-row-name">
                    {e.username}
                    {e.is_me && " (kamu)"}
                  </span>
                  {final && e.prize_xp > 0 && <span className="ls-prize">+{fmt(e.prize_xp)} XP</span>}
                  <span className="ls-row-pts">{fmt(e.score)} pts</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {me && !meShown && (
        <div className="ls-me">
          <span className="ls-me-rank">#{me.rank}</span>
          <span className="ls-me-avatar">{initialsOf(me.username)}</span>
          <span className="ls-me-name">
            <b>{me.username}</b>
            <small>Posisimu</small>
          </span>
          <span className="ls-me-pts">{fmt(me.score)} pts</span>
        </div>
      )}
    </section>
  );
}

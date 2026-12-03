import { useEffect, useRef, useState } from "react";
import { DEFAULT_SCENE } from "../lib/scenes.js";
import { Landmark, RegionLand, Weather } from "./ExpeditionScenery.jsx";
import "./ExpeditionTrail.css";

/*
  Jalur Ekspedisi: visualisasi bertema pendakian untuk halaman tantangan.
  Base camp (kiri) -> satu pos per test case -> tujuan (kanan).
  Latar, landmark tujuan, cuaca, dan narasi menyesuaikan soal (prop scene, lihat lib/scenes.js).

  mode (objek dengan id unik per aksi, supaya animasi diputar ulang):
    { type: "idle" }                      diam di base camp (atau puncak jika sudah selesai)
    { type: "wait", action: "run"|"submit" } menunggu server
    { type: "scout", ok, note }           hasil "Jalankan Kode": mengintai Pos 1
    { type: "climb", result }             hasil submit: mendaki pos demi pos (animasi)
    { type: "final", result }             keadaan akhir hasil submit, tanpa animasi
*/

const W = 1000;
const H = 170;
const BASE = { x: 55, y: 140 };
const SUMMIT = { x: 925, y: 62 };

const WALK_MS = 520;
const MARK_MS = 420;

const pct = (p) => ({ left: (p.x / W) * 100 + "%", top: (p.y / H) * 100 + "%" });

function campPoints(n) {
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / (n + 1);
    return {
      x: BASE.x + (SUMMIT.x - BASE.x) * t,
      y: BASE.y + (SUMMIT.y - BASE.y) * t + (i % 2 ? -9 : 9),
    };
  });
}

// Jalur melengkung halus melewati semua titik
function trailPath(points) {
  return points.reduce((d, p, i) => {
    if (i === 0) return `M${p.x},${p.y}`;
    const prev = points[i - 1];
    const mx = prev.x + (p.x - prev.x) / 2;
    return `${d} C${mx},${prev.y} ${mx},${p.y} ${p.x},${p.y}`;
  }, "");
}

const failMsgOf = (status, k, hz) =>
  status === "runtime_error"
    ? `${hz.runtime} di Pos ${k}: kode error saat dijalankan.`
    : status === "timeout"
      ? `${hz.timeout} di Pos ${k}: waktu habis (cek perulangan).`
      : `${hz.wrong} di Pos ${k}: output belum sesuai.`;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* Urutan "frame" animasi untuk satu aksi. Frame terakhir = keadaan akhir. */
function buildFrames(mode, n, solved, summitText, scene) {
  const { place, hazard } = scene;
  const pending = Array(n).fill("pending");

  if (mode.type === "idle") {
    return [
      solved
        ? { pos: n, camps: Array(n).fill("ok"), pose: "cheer", planted: true, tone: "good", msg: `${place} sudah kamu taklukkan. Submit lagi tidak mengubah poin.` }
        : { pos: -1, camps: pending, pose: "idle", tone: "info", msg: `Base camp. ${n} pos menuju ${place}. Jalankan kode untuk mengintai, submit untuk berangkat.` },
    ];
  }

  if (mode.type === "wait") {
    return [
      {
        pos: -1,
        camps: pending,
        pose: "wait",
        jump: true,
        tone: "info",
        msg: mode.action === "run" ? "Menyalakan senter, mengintai jalur contoh…" : "Mengemas perlengkapan, server sedang menilai kodemu…",
      },
    ];
  }

  if (mode.type === "scout") {
    const camps = [...pending];
    camps[0] = mode.ok ? "scout-ok" : "scout-fail";
    return [
      { pos: -1, camps: pending, pose: "idle", jump: true, msg: "Berangkat mengintai…", tone: "info", delay: 0 },
      { pos: 0, camps: pending, pose: "walk", msg: "Mengintai Pos 1 dengan input contoh…", tone: "info", delay: 60 },
      {
        pos: 0,
        camps,
        pose: mode.ok ? "idle" : "slip",
        shake: !mode.ok,
        tone: mode.ok ? "good" : "bad",
        msg: mode.ok
          ? `Jalur contoh aman! Submit untuk menempuh semua pos menuju ${place} (termasuk yang tersembunyi).`
          : mode.note || "Jalur contoh belum aman. Cek terminal di bawah.",
        delay: WALK_MS,
      },
    ];
  }

  // climb / final
  const result = mode.result;
  const tests = result.results ?? [];
  const frames = [{ pos: -1, camps: [...pending], pose: "idle", jump: true, tone: "info", msg: "Berangkat dari base camp…", delay: 0 }];

  if (result.status === "rule_violation") {
    frames.push({ pos: -1, camps: [...pending], pose: "blocked", shake: true, tone: "bad", msg: `Izin menuju ${place} ditolak: kodemu melanggar aturan penulisan.`, delay: MARK_MS });
    return frames;
  }

  const camps = [...pending];
  for (let i = 0; i < n; i++) {
    const st = tests[i]?.status ?? "skipped";
    if (st === "skipped") break;
    frames.push({ pos: i, camps: [...camps], pose: "walk", tone: "info", msg: `Menuju Pos ${i + 1}…`, delay: i === 0 ? 80 : MARK_MS });
    if (st === "passed") {
      camps[i] = "ok";
      frames.push({ pos: i, camps: [...camps], pose: "idle", tone: "good", msg: `Pos ${i + 1} aman, api unggun menyala!`, delay: WALK_MS });
    } else {
      camps[i] = "fail";
      const failMsg = failMsgOf(st, i + 1, hazard);
      frames.push({ pos: i, camps: [...camps], pose: "slip", shake: true, tone: "bad", msg: failMsg, delay: WALK_MS });

      // Pos sisanya tetap dinilai server (kecuali setelah timeout): tampilkan hasil aslinya.
      for (let j = i + 1; j < n; j++) {
        const sj = tests[j]?.status ?? "skipped";
        camps[j] = sj === "passed" ? "ok" : sj === "skipped" ? "skip" : "fail";
      }
      const safe = camps.filter((c) => c === "ok").length;
      if (i + 1 < n) {
        frames.push({
          pos: i,
          camps: [...camps],
          pose: "slip",
          tone: "bad",
          msg: `${failMsg} Hasil semua pos: ${safe} dari ${n} aman.`,
          delay: MARK_MS + 200,
        });
      }
      return frames;
    }
  }

  if (result.status === "accepted") {
    frames.push({ pos: n, camps: [...camps], pose: "walk", tone: "info", msg: `Menuju ${place}…`, delay: MARK_MS });
    frames.push({ pos: n, camps: [...camps], pose: "cheer", planted: true, celebrate: true, tone: "good", msg: summitText, delay: WALK_MS });
  }
  return frames;
}

/* ---------- Gambar ---------- */
const Explorer = () => (
  <svg viewBox="0 0 40 52" width="34" height="44" aria-hidden="true">
    <g className="xp-leg xp-leg-a">
      <path d="M17 36 L15 48" stroke="#1d273d" strokeWidth="4" strokeLinecap="round" />
      <path d="M13 48 h5" stroke="#2b1a14" strokeWidth="3" strokeLinecap="round" />
    </g>
    <g className="xp-leg xp-leg-b">
      <path d="M23 36 L25 48" stroke="#253250" strokeWidth="4" strokeLinecap="round" />
      <path d="M24 48 h5" stroke="#2b1a14" strokeWidth="3" strokeLinecap="round" />
    </g>
    <rect x="7" y="17" width="10" height="17" rx="3" fill="#ff7a59" />
    <rect x="8" y="14" width="8" height="5" rx="2" fill="#c95a3f" />
    <rect x="13" y="17" width="15" height="21" rx="6" fill="#7fb5e8" />
    <path d="M14 27 h13" stroke="#5e93c7" strokeWidth="2" />
    <g className="xp-arm">
      <path d="M26 22 L32 29" stroke="#7fb5e8" strokeWidth="4" strokeLinecap="round" />
      <path d="M33 18 L31 50" stroke="#e6edf7" strokeWidth="1.6" strokeLinecap="round" />
    </g>
    <circle cx="21" cy="11" r="6.5" fill="#f2c7a5" />
    <path d="M14.5 10 a6.5 6.5 0 0 1 13 0 z" fill="#ffb396" />
    <rect x="14" y="9" width="14" height="2.6" rx="1.3" fill="#ff7a59" />
    <circle cx="21" cy="3.2" r="2.2" fill="#ffd9cc" />
    <circle cx="23.5" cy="12.5" r="0.9" fill="#1d273d" />
    <circle className="xp-lamp" cx="27.5" cy="10" r="1.6" fill="#ffe7a3" />
  </svg>
);

const CampIcon = ({ state }) => {
  if (state === "ok")
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" fill="currentColor" />
      </svg>
    );
  if (state === "fail")
    return (
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    );
  if (state === "scout-ok" || state === "scout-fail")
    return (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        {state === "scout-ok" ? <path d="M5 12l5 5 9-10" /> : <path d="M12 6v8M12 18v.5" />}
      </svg>
    );
  // pending / skip: tenda
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 19L12 5l9 14z" />
      <path d="M12 19v-5" />
    </svg>
  );
};

const LockMini = () => (
  <svg viewBox="0 0 24 24" width="9" height="9" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.6" />
  </svg>
);

const SPARKS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  const r = 34 + (i % 3) * 12;
  return { dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.8 - 10, d: (i % 4) * 60 };
});

/* ---------- Komponen ---------- */
export default function ExpeditionTrail({ total, hidden = [], mode, solved = false, summitText, onDone, compact = false, scene = DEFAULT_SCENE }) {
  summitText ??= `Tiba di ${scene.place}!`;
  const n = Math.max(1, total || 1, mode.result?.results?.length ?? 0);
  const [frame, setFrame] = useState(() => buildFrames(mode, n, solved, summitText, scene).at(-1));
  const [animating, setAnimating] = useState(false);
  const timers = useRef([]);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const finish = (frames) => {
    clear();
    setFrame(frames.at(-1));
    setAnimating(false);
    doneRef.current?.();
  };

  useEffect(() => {
    const frames = buildFrames(mode, n, solved, summitText, scene);
    clear();
    const animated = mode.type === "scout" || mode.type === "climb";
    if (!animated || reducedMotion()) {
      setFrame(frames.at(-1));
      setAnimating(false);
      if (mode.type === "climb") {
        timers.current.push(setTimeout(() => doneRef.current?.(), 900));
      }
      return clear;
    }

    setAnimating(true);
    let t = 0;
    frames.forEach((f, i) => {
      t += f.delay ?? 0;
      timers.current.push(
        setTimeout(() => {
          setFrame(f);
          if (i === frames.length - 1) {
            setAnimating(false);
            if (mode.type === "climb") {
              timers.current.push(setTimeout(() => doneRef.current?.(), f.celebrate ? 1500 : 1300));
            }
          }
        }, t),
      );
    });
    return clear;
    // mode.id menandai aksi baru; n/solved/summitText ikut aksi itu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode.id, mode.type]);

  const camps = campPoints(n);
  const points = [BASE, ...camps, SUMMIT];
  // Di tujuan, pendaki berdiri di kiri landmark (atau sedikit di bawah bendera puncak)
  // supaya tidak menutupinya dan tidak terpotong tepi atas.
  const hasLandmark = scene.landmark !== "flag";
  const atSummit = hasLandmark ? { x: SUMMIT.x - 20, y: SUMMIT.y + 16 } : { x: SUMMIT.x - 4, y: SUMMIT.y + 20 };
  const at = frame.pos < 0 ? BASE : frame.pos >= n ? atSummit : camps[frame.pos];
  const atGoal = hasLandmark && frame.pos >= n;
  const lit = frame.camps.filter((c) => c === "ok").length;
  const skip = () => finish(buildFrames(mode, n, solved, summitText, scene));

  return (
    <section
      className={`xp-trail rg-${scene.region} wx-${scene.weather}` + (compact ? " is-compact" : "") + (frame.shake ? " is-shake" : "")}
      aria-label={`Jalur ekspedisi menuju ${scene.place}`}
    >
      <div className="xp-head">
        <span className="xp-label">{scene.regionName}</span>
        <span className="xp-count">
          {lit} / {n} pos{frame.planted ? " • tiba" : ""}
        </span>
        <span className="xp-dest" title={scene.place}>
          → {scene.place}
        </span>
        {animating && mode.type === "climb" && (
          <button type="button" className="xp-skip" onClick={skip}>
            Lewati animasi
          </button>
        )}
      </div>

      <div className="xp-scene">
        <RegionLand region={scene.region} pathD={trailPath(points)} />
        <Weather particle={scene.particle} weather={scene.weather} />

        <span className="xp-base" style={pct(BASE)} title="Base camp" />

        {camps.map((p, i) => {
          const st = frame.camps[i];
          const isHidden = mode.result?.results?.[i]?.hidden ?? hidden[i];
          return (
            <span key={i} className={`xp-camp is-${st}`} style={pct(p)}>
              <span className="xp-camp-dot">
                <CampIcon state={st} />
              </span>
              <span className="xp-camp-label">
                {isHidden && <LockMini />}
                Pos {i + 1}
              </span>
            </span>
          );
        })}

        <span className="xp-goal" style={pct(SUMMIT)}>
          <Landmark kind={scene.landmark} planted={frame.planted} />
        </span>

        {frame.celebrate && (
          <span className="xp-sparks" style={pct(SUMMIT)} aria-hidden="true">
            {SPARKS.map((s, i) => (
              <i key={i} style={{ "--dx": s.dx + "px", "--dy": s.dy + "px", animationDelay: s.d + "ms" }} />
            ))}
            <b className="xp-xp">{summitText.match(/\+\d+ XP/)?.[0] ?? "★"}</b>
          </span>
        )}

        <span
          className={`xp-explorer is-${frame.pose}${frame.jump ? " is-jump" : ""}${frame.pos < 0 ? " at-base" : ""}${atGoal ? " at-goal" : ""}`}
          style={pct(at)}
          aria-hidden="true"
        >
          <Explorer />
          {frame.pose === "blocked" && <span className="xp-bubble">!</span>}
        </span>
      </div>

      <p className={"xp-msg is-" + (frame.tone ?? "info")} aria-live="polite">
        {frame.msg}
      </p>
    </section>
  );
}

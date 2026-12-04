import { useEffect, useRef, useState } from "react";
import { DEFAULT_SCENE } from "../lib/scenes.js";
import { Landmark, RegionLand, Weather } from "./ExpeditionScenery.jsx";
import "./ExpeditionTrail.css";

/*
  Jalur Ekspedisi Modul: visualisasi bertema pendakian untuk halaman tantangan.
  Base camp (kiri) -> satu pos per TANTANGAN modul (E1, E2, M1, ...) -> puncak modul (kanan).
  Setiap tantangan yang benar menaikkan pendaki tepat SATU pos; tantangan terakhir membawanya
  ke puncak. Jawaban salah tidak menaikkan pos (pendaki tergelincir lalu kembali ke posnya).

  props:
    stops   [{ code, solved }]  tantangan modul berurutan (solved = sebelum aksi ini)
    current indeks tantangan yang sedang dikerjakan
    scene   latar/cuaca/narasi (lib/scenes.js, moduleSceneFor)

  mode (objek dengan id unik per aksi, supaya animasi diputar ulang):
    { type: "idle" }                         diam di pos terakhir (atau puncak jika modul selesai)
    { type: "wait", action: "run"|"submit" } menunggu server
    { type: "scout", ok, note }              hasil "Jalankan Kode": mengintai pos berikutnya
    { type: "climb", result }                hasil submit: naik satu pos / tergelincir (animasi)
    { type: "final", result }                keadaan akhir hasil submit, tanpa animasi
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
    ? `${hz.runtime} sebelum Pos ${k}: kode error saat dijalankan.`
    : status === "timeout"
      ? `${hz.timeout} sebelum Pos ${k}: waktu habis (cek perulangan).`
      : `${hz.wrong} sebelum Pos ${k}: output belum sesuai.`;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const posName = (p) => (p < 0 ? "base camp" : `Pos ${p + 1}`);

/* Keadaan pos: ok (sudah ditaklukkan), target (tantangan ini), locked (belum terbuka), pending. */
function campStates(n, done, k) {
  return Array.from({ length: n }, (_, i) => (i < done ? "ok" : i === k ? "target" : i > k ? "locked" : "pending"));
}

/* Urutan "frame" animasi untuk satu aksi. Frame terakhir = keadaan akhir. */
function buildFrames(mode, stops, k, summitText, scene) {
  const { place, hazard } = scene;
  const n = stops.length;
  const done = stops.filter((s) => s.solved).length;
  const code = stops[k]?.code ?? "tantangan ini";
  const home = done >= n ? n : done - 1; // -1 = base camp, n = puncak
  const camps = campStates(n, done, k);
  const alreadyDone = Boolean(stops[k]?.solved);
  const atHome = { pos: home, camps, pose: done >= n ? "cheer" : "idle", planted: done >= n };

  if (mode.type === "idle") {
    if (done >= n)
      return [{ ...atHome, tone: "good", msg: `${place} sudah kamu taklukkan! Semua ${n} tantangan modul ini selesai.` }];
    if (alreadyDone)
      return [{ ...atHome, tone: "good", msg: `${code} sudah selesai (Pos ${k + 1}). Kamu sekarang di ${posName(home)} dari ${n} pos.` }];
    const next = k === n - 1 ? `Pos ${k + 1}, lalu ke ${place}` : `Pos ${k + 1}`;
    return [
      {
        ...atHome,
        tone: "info",
        msg:
          done === 0
            ? `Base camp. Selesaikan ${code} untuk naik ke ${next}. ${n} pos menuju ${place}.`
            : `Kamu di ${posName(home)}. Selesaikan ${code} untuk naik ke ${next}.`,
      },
    ];
  }

  if (mode.type === "wait") {
    return [
      {
        ...atHome,
        pose: "wait",
        jump: true,
        tone: "info",
        msg: mode.action === "run" ? "Menyalakan senter, mengintai jalur contoh…" : "Mengemas perlengkapan, server sedang menilai kodemu…",
      },
    ];
  }

  if (mode.type === "scout") {
    const scouted = [...camps];
    if (!alreadyDone && k < n) scouted[k] = mode.ok ? "scout-ok" : "scout-fail";
    return [
      { ...atHome, jump: true, tone: "info", msg: "Mengintai jalur ke pos berikutnya…", delay: 0 },
      {
        ...atHome,
        camps: scouted,
        pose: mode.ok ? atHome.pose : "slip",
        shake: !mode.ok,
        tone: mode.ok ? "good" : "bad",
        msg: mode.ok
          ? alreadyDone
            ? `Jalur contoh aman. ${code} sudah selesai, jadi posmu tidak berubah.`
            : `Jalur contoh aman! Submit untuk naik ke Pos ${k + 1} (semua test, termasuk yang tersembunyi, harus lolos).`
          : mode.note || "Jalur contoh belum aman. Cek terminal di bawah.",
        delay: WALK_MS,
      },
    ];
  }

  // climb / final
  const result = mode.result;
  const frames = [{ ...atHome, pose: "idle", planted: false, jump: true, tone: "info", msg: `Berangkat dari ${posName(home)}…`, delay: 0 }];

  if (result.status === "rule_violation") {
    frames.push({ ...atHome, pose: "blocked", shake: true, tone: "bad", msg: `Izin naik ke Pos ${k + 1} ditolak: kodemu melanggar aturan penulisan.`, delay: MARK_MS });
    return frames;
  }

  if (result.status === "accepted") {
    if (!result.newly_solved) {
      frames.push({
        ...atHome,
        tone: "good",
        msg: `Kodemu benar lagi! ${code} sudah ditaklukkan sebelumnya, jadi posmu tetap di ${posName(home)}.`,
        delay: MARK_MS,
      });
      return frames;
    }
    const xp = result.progress?.points_awarded;
    const after = [...camps];
    after[k] = "ok";
    frames.push({ pos: k, camps, pose: "walk", tone: "info", msg: `Mendaki ke Pos ${k + 1}…`, delay: 80 });
    frames.push({
      pos: k,
      camps: after,
      pose: "cheer",
      tone: "good",
      msg: `Pos ${k + 1} (${code}) tercapai, api unggun menyala!${xp ? ` +${xp} XP` : ""}`,
      delay: WALK_MS,
    });
    if (after.every((c) => c === "ok")) {
      frames.push({ pos: n, camps: after, pose: "walk", tone: "info", msg: `Semua pos aman! Menuju ${place}…`, delay: MARK_MS + 200 });
      frames.push({ pos: n, camps: after, pose: "cheer", planted: true, celebrate: true, tone: "good", msg: summitText, delay: WALK_MS });
    }
    return frames;
  }

  // Gagal: mencoba naik, tergelincir, lalu kembali ke pos semula (tidak naik).
  const tests = result.results ?? [];
  const passed = tests.filter((t) => t.status === "passed").length;
  const firstFail = tests.find((t) => t.status !== "passed" && t.status !== "skipped")?.status ?? result.status;
  const failMsg = failMsgOf(firstFail, k + 1, hazard);
  const failed = [...camps];
  failed[k] = "fail";
  const summary = tests.length ? ` ${passed} dari ${tests.length} test lolos.` : "";
  frames.push({ pos: k, camps, pose: "walk", tone: "info", msg: `Mencoba naik ke Pos ${k + 1}…`, delay: 80 });
  frames.push({ pos: k, camps: failed, pose: "slip", shake: true, tone: "bad", msg: failMsg + summary, delay: WALK_MS });
  frames.push({
    ...atHome,
    camps: failed,
    pose: "slip",
    tone: "bad",
    msg: `${failMsg}${summary} Kamu kembali ke ${posName(home)}; perbaiki kodemu lalu coba lagi.`,
    delay: MARK_MS + 300,
  });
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
export default function ExpeditionTrail({ stops, current = 0, mode, summitText, onDone, compact = false, scene = DEFAULT_SCENE }) {
  stops = stops?.length ? stops : [{ code: "", solved: false }];
  const n = stops.length;
  const k = Math.min(Math.max(0, current), n - 1);
  summitText ??= `Tiba di ${scene.place}!`;
  const build = () => buildFrames(mode, stops, k, summitText, scene);
  const [frame, setFrame] = useState(() => build().at(-1));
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
    const frames = build();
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
    // mode.id menandai aksi baru; stops/summitText ikut aksi itu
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
  const skip = () => finish(build());

  return (
    <section
      className={`xp-trail rg-${scene.region} wx-${scene.weather}` + (compact ? " is-compact" : "") + (frame.shake ? " is-shake" : "")}
      aria-label={`Jalur ekspedisi modul menuju ${scene.place}`}
    >
      <div className="xp-head">
        <span className="xp-label">{scene.regionName}</span>
        <span className="xp-count">
          {lit} / {n} pos{frame.planted ? " • puncak" : ""}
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
          return (
            <span key={i} className={`xp-camp is-${st}`} style={pct(p)} title={stops[i].code ? `Pos ${i + 1}: ${stops[i].code}` : undefined}>
              <span className="xp-camp-dot">
                <CampIcon state={st} />
              </span>
              <span className="xp-camp-label">
                {st === "locked" && <LockMini />}
                Pos {i + 1}
                {stops[i].code && <small> · {stops[i].code}</small>}
              </span>
            </span>
          );
        })}

        <span className="xp-goal" style={pct(SUMMIT)}>
          <Landmark kind={scene.landmark} planted={frame.planted} />
        </span>

        {frame.celebrate && (
          <span className="xp-sparks" style={pct(SUMMIT)} aria-hidden="true">
            {SPARKS.map((sp, i) => (
              <i key={i} style={{ "--dx": sp.dx + "px", "--dy": sp.dy + "px", animationDelay: sp.d + "ms" }} />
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

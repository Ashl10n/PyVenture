import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import ExpeditionTrail from "../components/ExpeditionTrail.jsx";
import { getExercise, getExerciseContext, nextHint, runCode, submitCode, userKey } from "../lib/api.js";
import { DIFFICULTY, normalizeOutput, sameOutput } from "../lib/learning.js";
import { moduleSceneFor } from "../lib/scenes.js";
import { errorLineOf, parsePyError } from "../lib/pyerrors.js";
import { CodeArea, ErrorExplain } from "../components/CodeErrors.jsx";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./codepage.css";

const storageKey = (slug) => userKey("pyventure-solution:" + slug);
// Error terakhir (hasil Run/Submit) disimpan supaya garis merahnya tetap ada saat kembali dari halaman hasil.
const errorKey = (slug) => userKey("pyventure-error:" + slug);
const loadError = (slug) => {
  try {
    return JSON.parse(sessionStorage.getItem(errorKey(slug))) ?? null;
  } catch {
    return null;
  }
};

/* Error Python pertama dari hasil submit (hanya test contoh yang membawa pesan error). */
const submitErrorOf = (result, code) => {
  if (result.status !== "runtime_error") return null;
  const failed = result.results?.find((r) => r.status === "runtime_error" && r.error);
  return failed ? parsePyError(failed.error, code) : null;
};
const loadCode = (slug, starter) => {
  try {
    return sessionStorage.getItem(storageKey(slug)) ?? starter;
  } catch {
    return starter;
  }
};

/* Ambil baris error terakhir dari traceback Python */
const lastLine = (s) => String(s).trim().split("\n").pop();

const formatTime = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/* Hasil "Jalankan Kode" -> mode intai untuk jalur ekspedisi (bahaya sesuai wilayah soal) */
function scoutOf(r, { hazard }) {
  if (r.timed_out) return { type: "scout", ok: false, note: `${hazard.timeout}: waktu habis di jalur contoh. Cek perulangan tak berujung.` };
  if (r.exit_code !== 0) return { type: "scout", ok: false, note: `${hazard.runtime}: kode error di jalur contoh. Lihat pesan di terminal.` };
  if (r.expected != null) {
    const same = r.call ? String(r.return_value).trim() === r.expected.trim() : sameOutput(r.stdout, r.expected);
    if (!same) return { type: "scout", ok: false, note: "Jalur contoh belum sesuai: hasil berbeda dari contoh. Bandingkan di terminal." };
  }
  return { type: "scout", ok: true };
}

// Teks saat tiba di puncak modul (tantangan terakhir modul baru saja selesai).
const summitTextOf = (result, { place }, bab) =>
  `${place} tercapai! Semua tantangan${bab ? ` Modul ${bab}` : ""} selesai. +${result.progress?.points_awarded ?? 0} XP`;

/* ---------- Ikon ---------- */
const PATHS = {
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z" />,
  check: <path d="M5 12l5 5 9-10" />,
  star: <path d="M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6z" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  file: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /></>,
  refresh: <path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6" />,
  terminal: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 10l3 2-3 2M13 15h4" /></>,
  play: <path d="M7 4l13 8-13 8z" />,
  send: <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />,
  list: <path d="M4 6h16M4 12h16M4 18h10" />,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  input: <path d="M10 17l5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />,
  output: <path d="M14 7l5 5-5 5M19 12H7M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4" />,
};

const Ic = ({ name, size = 14, fill = false }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={fill ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {PATHS[name]}
  </svg>
);

/* Timer pengerjaan (tampilan saja; waktu resmi dicatat server). Komponen sendiri
   supaya hanya angka ini yang di-render ulang tiap detik, bukan seluruh editor. */
function ElapsedTimer() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="code-timer" aria-label="Waktu pengerjaan">
      <Ic name="clock" size={13} /> {formatTime(elapsed)}
    </span>
  );
}

/* ---------- Halaman ---------- */
export default function CodePage() {
  const { slug } = useParams();
  const { data, error } = useApi(
    () => Promise.all([getExercise(slug), getExerciseContext(slug)]),
    [slug],
  );
  useTitle(data?.[0]?.title ?? "Quest");
  if (!data) {
    return (
      <div className="code-page">
        <Navbar active="quest" />
        <PageState error={error} backTo="/modul" backLabel="Kembali ke Modul" />
      </div>
    );
  }
  // key: reset editor, timer & terminal saat pindah soal
  return <QuestEditor key={slug} ex={data[0]} ctx={data[1]} />;
}

function QuestEditor({ ex, ctx }) {
  const navigate = useNavigate();
  const [code, setCode] = useState(() => loadCode(ex.slug, ex.starter_code ?? ""));
  const [lines, setLines] = useState([]);
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState(null); // null | "run" | "submit" | "hint"
  const [hints, setHints] = useState(ex.hints);
  const [pyError, setPyErrorState] = useState(() => loadError(ex.slug));
  const setPyError = (err) => {
    setPyErrorState(err);
    try {
      if (err) sessionStorage.setItem(errorKey(ex.slug), JSON.stringify(err));
      else sessionStorage.removeItem(errorKey(ex.slug));
    } catch {
      /* abaikan */
    }
  };

  const gutterRef = useRef(null);
  const escapeTab = useRef(false);

  const testTotal = ex.test_total || ex.samples.length || 1;
  // Jalur ekspedisi modul: satu pos per tantangan modul (E1, E2, M1, ...), puncak = modul selesai.
  // Tantangan yang benar menaikkan tepat satu pos.
  const stops = ctx.challenges?.length
    ? ctx.challenges.map((c) => ({ slug: c.slug, code: c.code, solved: c.solved }))
    : [{ slug: ex.slug, code: ctx.code, solved: ex.progress.solved }];
  const stopIndex = Math.max(0, stops.findIndex((c) => c.slug === ex.slug));
  // Latar & cuaca mengikuti modul dan tingkat kesulitan soal ini
  const scene = moduleSceneFor({ stageTitle: ctx.stage_title, stageSlug: ctx.stage_slug, difficulty: ex.difficulty });
  const [trail, setTrail] = useState({ id: 0, type: "idle" });
  const trailId = useRef(0);
  const pendingResult = useRef(null);
  const showTrail = (m) => setTrail({ ...m, id: ++trailId.current });

  // Simpan kode supaya tidak hilang saat "Coba Lagi"
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(ex.slug), code);
    } catch {
      /* abaikan */
    }
  }, [code, ex.slug]);

  const lineCount = Math.max(13, code.split("\n").length);
  const errLine = errorLineOf(pyError, code);
  // Mode fungsi: dinilai dari nilai return fungsi (contoh berisi pemanggilan, mis. ganjil_genap(4)).
  const fnMode = ex.samples?.some((s) => s.mode === "function") ?? false;
  const rules = [
    ...ex.rules.required.map((r) => "Wajib menggunakan: " + r.trim()),
    ...ex.rules.forbidden.map((r) => "Tidak boleh menggunakan: " + r.trim()),
  ];

  const run = async () => {
    if (busy) return;
    const cmd = { kind: "cmd", text: "$ python solution.py" };
    if (!code.trim()) {
      setLines([cmd, { kind: "err", text: "Editor masih kosong. Tulis kode dulu." }]);
      return;
    }
    setBusy("run");
    setLines([cmd, { kind: "out", text: "Menjalankan di server..." }]);
    showTrail({ type: "wait", action: "run" });
    try {
      const r = await runCode(ex.slug, code);
      showTrail(scoutOf(r, scene));
      setPyError(!r.timed_out && r.exit_code !== 0 ? parsePyError(r.stderr, code) : null);
      const out = [cmd];
      if (r.call) {
        // Mode fungsi: yang dinilai adalah nilai return, bukan print.
        out.push({ kind: "out", text: "# memanggil: " + r.call });
        if (r.stdout) out.push({ kind: "out", text: r.stdout.trimEnd() });
        if (r.timed_out) out.push({ kind: "err", text: "Waktu habis. Periksa perulangan tak berujung." });
        else if (r.exit_code !== 0) out.push({ kind: "err", text: lastLine(r.stderr) });
        else out.push({ kind: "out", text: "return: " + (r.return_value ?? "(tidak ada)") });
        if (r.expected != null && !r.timed_out && r.exit_code === 0) {
          const same = String(r.return_value).trim() === r.expected.trim();
          let text = same ? "✓ Sama dengan return contoh" : "✗ Return yang diharapkan: " + r.expected;
          if (!same && r.return_value === "None") text += "\n(Fungsimu belum me-return nilai. Gunakan return, bukan print.)";
          out.push({ kind: same ? "ok" : "err", text });
        }
      } else {
        if (r.stdin) out.push({ kind: "out", text: "# input contoh:\n" + r.stdin.trimEnd() });
        if (r.stdout) out.push({ kind: "out", text: r.stdout.trimEnd() });
        if (r.timed_out) out.push({ kind: "err", text: "Waktu habis. Periksa perulangan tak berujung." });
        else if (r.exit_code !== 0) out.push({ kind: "err", text: lastLine(r.stderr) });
        else if (!r.stdout) out.push({ kind: "out", text: "(tidak ada output)" });
        if (r.expected != null && !r.timed_out && r.exit_code === 0) {
          const same = sameOutput(r.stdout, r.expected);
          out.push({ kind: same ? "ok" : "err", text: same ? "✓ Sama dengan output contoh" : "✗ Berbeda dari output contoh:\n" + normalizeOutput(r.expected) });
        }
      }
      setLines(out);
      setStats({ ms: r.time_ms });
    } catch (err) {
      setLines([cmd, { kind: "err", text: err.message }]);
      showTrail({ type: "idle" });
    } finally {
      setBusy(null);
    }
  };

  const submit = async () => {
    if (busy) return;
    if (!code.trim()) {
      setLines([{ kind: "err", text: "Editor masih kosong. Tulis kode dulu." }]);
      return;
    }
    setBusy("submit");
    showTrail({ type: "wait", action: "submit" });
    try {
      const result = await submitCode(ex.slug, code);
      setPyError(submitErrorOf(result, code));
      if (result.status === "accepted") {
        try {
          sessionStorage.removeItem(storageKey(ex.slug));
        } catch {
          /* abaikan */
        }
      }
      // Pindah ke halaman hasil setelah animasi pendakian selesai (lihat onClimbDone).
      pendingResult.current = result;
      showTrail({ type: "climb", result });
    } catch (err) {
      setLines([{ kind: "err", text: err.message }]);
      showTrail({ type: "idle" });
      setBusy(null);
    }
  };

  const onClimbDone = () => {
    const result = pendingResult.current;
    if (!result) return;
    pendingResult.current = null;
    navigate("/quest/" + ex.slug + "/hasil", {
      state: {
        result,
        title: ex.title,
        xp: ex.xp,
        penaltyPercent: ex.penalty_percent ?? 30,
        stageSlug: ctx.stage_slug,
        difficulty: ex.difficulty,
        testTotal,
        samplesCount: ex.samples.length,
        stops,
        stopIndex,
        stageTitle: ctx.stage_title,
        bab: ctx.bab,
      },
    });
  };

  const revealHint = async () => {
    if (busy) return;
    setBusy("hint");
    try {
      setHints(await nextHint(ex.slug));
    } catch (err) {
      setLines([{ kind: "err", text: err.message }]);
    } finally {
      setBusy(null);
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      run();
      return;
    }
    if (e.key === "Escape") {
      escapeTab.current = true; // Esc lalu Tab = pindah fokus keluar dari editor
      return;
    }
    if (e.key === "Tab" && !e.shiftKey) {
      if (escapeTab.current) {
        escapeTab.current = false;
        return;
      }
      e.preventDefault();
      const ta = e.target;
      const { selectionStart: s, selectionEnd: end } = ta;
      setCode(code.slice(0, s) + "    " + code.slice(end));
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = s + 4;
      });
      return;
    }
    escapeTab.current = false;
  };

  return (
    <div className="code-page">
      <Navbar active="quest" />

      <div className="code-shell">
        {/* ---------- Header level ---------- */}
        <div className="code-top">
          <div className="code-heading">
            <Link to={"/modul/" + ctx.stage_slug} className="code-back">
              <Ic name="back" size={12} /> Kembali ke Modul
            </Link>
            <div>
              <span className="code-mono">Expedition Track • Modul {ctx.bab}</span>
              <strong className="code-chapter">{ctx.stage_title}</strong>
            </div>
          </div>

          <ol className="code-levels" aria-label="Tantangan modul">
            {ctx.challenges.map((c) => {
              const state = c.slug === ex.slug ? "active" : c.state === "done" ? "done" : c.state === "current" ? "open" : "locked";
              const icon = state === "done" ? "check" : state === "active" ? "star" : state === "open" ? "play" : "lock";
              const body = (
                <>
                  <Ic name={icon} size={state === "open" ? 9 : 11} fill={state === "active" || state === "open"} />
                  {c.code}
                </>
              );
              return (
                <li key={c.slug}>
                  {state === "done" || state === "open" ? (
                    <Link to={"/quest/" + c.slug} className={`code-level is-${state}`} title={c.title}>
                      {body}
                    </Link>
                  ) : (
                    <span
                      className={`code-level is-${state}`}
                      aria-current={state === "active" ? "step" : undefined}
                      title={state === "locked" ? "Selesaikan tantangan sebelumnya dulu" : c.title}
                    >
                      {body}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="code-meta">
            <ElapsedTimer />
            <button
              type="button"
              className="code-hint-btn"
              onClick={revealHint}
              disabled={!!busy || hints.revealed >= hints.total}
            >
              <Ic name="bulb" size={13} /> Hint Clue ({hints.revealed}/{hints.total})
            </button>
          </div>
        </div>

        <ExpeditionTrail
          stops={stops}
          current={stopIndex}
          mode={trail}
          summitText={trail.result ? summitTextOf(trail.result, scene, ctx.bab) : undefined}
          scene={scene}
          onDone={onClimbDone}
        />

        <div className="code-grid">
          {/* ---------- Panel soal ---------- */}
          <section className="code-brief" aria-label="Instruksi soal">
            <div className="code-brief-head">
              <span className="code-mono">
                {ctx.code} • {ex.xp} poin • ±{ex.estimated_minutes} menit
              </span>
              <span className="code-diff">{DIFFICULTY[ex.difficulty]}</span>
              <h1 className="code-title">{ex.title}</h1>
              <span className="code-mono">Deskripsi Tantangan</span>
            </div>

            <div className="code-brief-tab">
              <span>
                <Ic name="list" size={13} /> Instruksi Soal
              </span>
            </div>

            <div className="code-brief-body">
              <div className="code-topic">
                <span className="code-topic-icon">
                  <Ic name="bolt" size={16} fill />
                </span>
                <div>
                  <span className="code-mono code-topic-label">{ctx.stage_title}</span>
                  {ex.story && <p className="code-story">{ex.story}</p>}
                  <p className="code-instruction">{ex.description}</p>
                </div>
              </div>

              {rules.length > 0 && (
                <ul className="code-rules" aria-label="Aturan penulisan kode">
                  {rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}

              {ex.progress.wrong_count > 0 && !ex.progress.solved && (
                <p className="code-penalty">
                  Kamu sudah {ex.progress.wrong_count}x gagal: poin tantangan ini menjadi{" "}
                  {Math.floor((ex.xp * (100 - ex.penalty_percent)) / 100)}.{" "}
                  <Link to={"/quest/" + ex.slug + "/pembahasan"}>Lihat pembahasan</Link>
                </p>
              )}

              {hints.items.length > 0 && (
                <ol className="code-hints" aria-label="Petunjuk yang dibuka">
                  {hints.items.map((h) => (
                    <li key={h.position}>
                      <strong>Hint {h.position}:</strong> {h.content}
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="code-io">
              <div>
                <h2 className="code-io-title">
                  <Ic name="input" size={12} /> {fnMode ? "Parameter Fungsi" : "Format Masukan (Input)"}
                </h2>
                <pre className="code-io-box">{ex.input_format}</pre>
              </div>
              <div>
                <h2 className="code-io-title is-out">
                  <Ic name="output" size={12} /> {fnMode ? "Nilai Return" : "Format Keluaran (Output)"}
                </h2>
                <pre className="code-io-box">{ex.output_format}</pre>
              </div>
              {fnMode && ex.samples.length > 0 && (
                <div className="code-io-wide">
                  <h2 className="code-io-title">
                    <Ic name="input" size={12} /> Contoh Pemanggilan → Return
                  </h2>
                  <pre className="code-io-box">
                    {ex.samples.map((s) => s.input + "  →  " + s.expected).join("\n")}
                  </pre>
                </div>
              )}
            </div>
          </section>

          {/* ---------- Panel editor ---------- */}
          <section className="code-ide" aria-label="Editor kode">
            <div className="code-ide-bar">
              <span className="code-file">
                <Ic name="file" size={12} /> solution.py <i aria-label="belum disimpan ke server" />
              </span>
              <span className="code-ver">
                <span>
                  <Ic name="terminal" size={12} /> Python 3
                </span>
                <button
                  type="button"
                  className="code-icon-btn"
                  onClick={() => {
                    const starter = ex.starter_code ?? "";
                    if (code !== starter && !window.confirm("Kembalikan kode awal? Perubahanmu akan hilang.")) return;
                    setCode(starter);
                  }}
                  aria-label="Kembalikan kode awal"
                  title="Kembalikan kode awal"
                >
                  <Ic name="refresh" size={12} />
                </button>
              </span>
            </div>

            <div className="code-editor">
              <div className="code-gutter" ref={gutterRef} aria-hidden="true">
                {Array.from({ length: lineCount }, (_, i) => (
                  <span key={i} className={i + 1 === errLine ? "ce-gutter-error" : undefined}>
                    {i + 1}
                  </span>
                ))}
              </div>
              <CodeArea
                className="code-textarea"
                code={code}
                error={pyError}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={handleKeyDown}
                onScroll={(e) => {
                  if (gutterRef.current) gutterRef.current.scrollTop = e.target.scrollTop;
                }}
                placeholder="Kode Python"
                spellCheck={false}
                wrap="off"
                aria-label="Editor kode solution.py"
              />
            </div>

            <ErrorExplain error={pyError} code={code} onClose={() => setPyError(null)} />

            <div className="code-terminal">
              <div className="code-terminal-bar">
                <span>
                  <Ic name="terminal" size={12} /> Terminal
                </span>
                <span className="code-stats">
                  <i /> {stats ? `${stats.ms} ms` : "— ms"}
                </span>
              </div>
              <pre className="code-terminal-body" aria-live="polite">
                {lines.length === 0 ? (
                  <span className="code-dim">Output akan tampil di sini.</span>
                ) : (
                  lines.map((l, i) => (
                    <span key={i} className={`code-line is-${l.kind}`}>
                      {l.text}
                    </span>
                  ))
                )}
              </pre>
            </div>

            <div className="code-actions">
              <span className="code-shortcut">
                <kbd>Ctrl</kbd> + <kbd>Enter</kbd> untuk Run
              </span>
              <button type="button" className="code-run" onClick={run} disabled={!!busy}>
                {busy === "run" ? "Menjalankan..." : "Jalankan Kode"} <Ic name="play" size={10} fill />
              </button>
              <button type="button" className="code-submit" onClick={submit} disabled={!!busy}>
                <Ic name="send" size={12} /> {busy === "submit" ? "Menilai..." : "Submit Solusi"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

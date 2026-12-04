import { useCallback, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import CopyButton from "../components/CopyButton.jsx";
import Countdown from "../components/Countdown.jsx";
import LiveStandings from "../components/LiveStandings.jsx";
import PageState from "../components/PageState.jsx";
import { CodeArea, ErrorExplain } from "../components/CodeErrors.jsx";
import { errorLineOf, parsePyError } from "../lib/pyerrors.js";
import { deleteCompetition, getCompetition, isAdmin, joinCompetition, runProblem, submitProblem, userKey } from "../lib/api.js";
import { formatRupiah } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import "./competitionworkspace.css";
import Footer from "../components/Footer.jsx";
import { useTitle } from "../lib/useTitle.js";

/* Abaikan spasi di akhir baris dan baris kosong di akhir (sama seperti penilai server) */
const norm = (s) =>
  String(s ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();

const oneLine = (s) => String(s ?? "").trim().split("\n").join(" ⏎ ");

const STATUS = { ok: "SUKSES", wrong: "GAGAL", error: "ERROR", timeout: "WAKTU HABIS" };
const VERDICT = {
  wrong_answer: "output tidak sesuai",
  runtime_error: "terjadi error",
  timeout: "waktu habis",
};

const loadDraft = (key, fallback) => {
  try {
    return sessionStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

/* ---------- Ikon ---------- */
const PATHS = {
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />,
  lines: <path d="M4 6h16M4 12h16M4 18h16" />,
  refresh: <path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6" />,
  contrast: <><circle cx="12" cy="12" r="9" /><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>,
  play: <path d="M7 4l13 8-13 8z" />,
  send: <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />,
  check: <path d="M5 12l5 5 9-10" />,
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

/* ---------- Satu sample (dengan tombol Salin) ---------- */
function Sample({ n, sample }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sample.input);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* abaikan */
    }
  };

  return (
    <section className="cw-sample" aria-label={"Sample " + n}>
      <div className="cw-sample-head">
        <span className="cw-label">Sample {n}</span>
        <button type="button" className="cw-copy" onClick={copy} aria-label={"Salin input sample " + n}>
          <Ic name="copy" size={11} /> {copied ? "Tersalin" : "Salin"}
        </button>
      </div>
      <span className="cw-io-label">{sample.mode === "function" ? "Pemanggilan:" : "Input:"}</span>
      <pre className="cw-io">{sample.input.trimEnd()}</pre>
      <span className="cw-io-label">{sample.mode === "function" ? "Return:" : "Output:"}</span>
      <pre className="cw-io">{sample.expected}</pre>
    </section>
  );
}

/* ---------- Editor + penilaian satu soal (semua dijalankan di server) ---------- */
function Solver({ comp, problem, ended, onSubmitted }) {
  const draftKey = userKey("pyventure-comp-draft-" + comp.slug + "-" + problem.label);
  const starter = problem.starter_code ?? "";

  const [code, setCode] = useState(() => loadDraft(draftKey, starter));
  const [sampleRun, setSampleRun] = useState(null);
  const [final, setFinal] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(null); // "run" | "submit" | null
  const [showLines, setShowLines] = useState(true);
  const [light, setLight] = useState(false);
  const [pyError, setPyError] = useState(null); // error Python terakhir -> garis merah + penjelasan

  const gutterRef = useRef(null);
  const escapeTab = useRef(false);

  const changeCode = (value) => {
    setCode(value);
    try {
      sessionStorage.setItem(draftKey, value); // supaya tidak hilang saat pindah soal
    } catch {
      /* abaikan */
    }
  };

  const lineCount = Math.max(14, code.split("\n").length);
  const errLine = errorLineOf(pyError, code);

  /* Jalankan kode terhadap setiap sample */
  const runSamples = async () => {
    if (busy) return;
    if (!code.trim()) {
      setNotice("Editor masih kosong. Tulis kode dulu.");
      return;
    }
    setNotice("");
    setFinal(null);
    setBusy("run");
    try {
      let ms = 0;
      const results = [];
      let firstError = null;
      for (const s of problem.samples) {
        const r = await runProblem(comp.slug, problem.label, code, s.input);
        ms += r.time_ms;
        if (!firstError && !r.timed_out && r.exit_code !== 0) firstError = parsePyError(r.stderr, code);
        const fn = s.mode === "function";
        const actual = fn ? r.return_value ?? "(tidak ada return)" : r.stdout;
        let status = "ok";
        if (r.timed_out) status = "timeout";
        else if (r.exit_code !== 0) status = "error";
        else if (fn ? actual !== s.expected : norm(actual) !== norm(s.expected)) status = "wrong";

        let got = actual;
        if (r.timed_out) got = "(waktu habis)";
        else if (r.exit_code !== 0) got = r.stderr.trim().split("\n").pop();
        results.push({ status, expected: s.expected, got, fn });
      }
      setSampleRun({ results, secs: ms / 1000 });
      setPyError(firstError);
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(null);
    }
  };

  /* Nilai terhadap semua test case (termasuk yang tersembunyi) */
  const submit = async () => {
    if (busy || ended) return;
    if (!code.trim()) {
      setNotice("Editor masih kosong. Tulis kode dulu.");
      return;
    }
    setNotice("");
    setBusy("submit");
    try {
      const r = await submitProblem(comp.slug, problem.label, code);
      setFinal({ ...r, fresh: !problem.solved });
      const failed = r.status === "runtime_error" ? r.results?.find((t) => t.status === "runtime_error" && t.error) : null;
      setPyError(failed ? parsePyError(failed.error, code) : null);
      onSubmitted();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    if (code !== starter && !window.confirm("Kembalikan kode awal? Perubahanmu akan hilang.")) return;
    changeCode(starter);
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      runSamples();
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
      changeCode(code.slice(0, s) + "    " + code.slice(end));
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = s + 4;
      });
      return;
    }
    escapeTab.current = false;
  };

  const okCount = sampleRun ? sampleRun.results.filter((r) => r.status === "ok").length : 0;

  return (
    <section className="cw-ide" aria-label="Editor kode">
      <div className="cw-ide-bar">
        <span className="cw-file">
          <span className="cw-lang">
            <Ic name="code" size={12} /> Python {comp.python_version}
          </span>
          solution.py
          {problem.solved && (
            <span className="cw-solved">
              <Ic name="check" size={10} /> Selesai
            </span>
          )}
        </span>
        <span className="cw-tools">
          <button
            type="button"
            className={"cw-tool" + (showLines ? " is-on" : "")}
            onClick={() => setShowLines((v) => !v)}
            aria-pressed={showLines}
            aria-label="Tampilkan nomor baris"
            title="Nomor baris"
          >
            <Ic name="lines" size={14} />
          </button>
          <button type="button" className="cw-tool" onClick={reset} aria-label="Kembalikan kode awal" title="Kode awal">
            <Ic name="refresh" size={14} />
          </button>
          <button
            type="button"
            className={"cw-tool" + (light ? " is-on" : "")}
            onClick={() => setLight((v) => !v)}
            aria-pressed={light}
            aria-label="Tema editor terang"
            title="Tema editor"
          >
            <Ic name="contrast" size={14} />
          </button>
        </span>
      </div>

      <div className={"cw-editor" + (light ? " is-light" : "")}>
        {showLines && (
          <div className="cw-gutter" ref={gutterRef} aria-hidden="true">
            {Array.from({ length: lineCount }, (_, i) => (
              <span key={i} className={i + 1 === errLine ? "ce-gutter-error" : undefined}>
                {i + 1}
              </span>
            ))}
          </div>
        )}
        <CodeArea
          className="cw-textarea"
          code={code}
          error={pyError}
          onChange={(e) => changeCode(e.target.value)}
          onKeyDown={handleKeyDown}
          onScroll={(e) => {
            if (gutterRef.current) gutterRef.current.scrollTop = e.target.scrollTop;
          }}
          placeholder="# Tulis kode Python di sini"
          spellCheck={false}
          wrap="off"
          aria-label="Editor kode solution.py"
        />
      </div>

      <ErrorExplain error={pyError} code={code} light={light} onClose={() => setPyError(null)} />

      <div className="cw-results" aria-live="polite">
        {notice && <p className="cw-notice">{notice}</p>}
        {ended && <p className="cw-notice">Kompetisi sudah berakhir. Jawaban tidak lagi dihitung.</p>}

        {sampleRun ? (
          <>
            <div className="cw-run-head">
              <span className={"cw-chip " + (okCount === sampleRun.results.length ? "is-ok" : "is-bad")}>
                {okCount === sampleRun.results.length ? "✓" : "✗"} Testcase Sample ({okCount}/
                {sampleRun.results.length} Passed)
              </span>
              <span className="cw-time">Waktu: {sampleRun.secs.toFixed(3)}s</span>
            </div>
            {sampleRun.results.map((r, i) => (
              <div className={"cw-case is-" + r.status} key={i}>
                <strong>
                  {r.status === "ok" ? "✓" : "✗"} Sample Case {i + 1}: {STATUS[r.status]}
                </strong>
                <span>
                  Expected: {oneLine(r.expected)} - {r.fn ? "Your Return" : "Your Output"}: {oneLine(r.got)}
                </span>
              </div>
            ))}
          </>
        ) : (
          !final && !notice && (
            <p className="cw-hint">
              Klik <b>Jalankan Kode</b> untuk menguji sample, atau tekan Ctrl + Enter.
            </p>
          )
        )}

        {final && (
          <div className={"cw-final " + (final.status === "accepted" ? "is-ok" : "is-bad")} role="status">
            {final.status === "accepted"
              ? `Jawaban diterima! Semua ${final.total} test case lolos.` +
                (final.fresh ? ` +${problem.points.toLocaleString("id-ID")} pts` : " (soal ini sudah dinilai sebelumnya)")
              : `Belum tepat: ${final.passed}/${final.total} test case lolos (${VERDICT[final.status] ?? "gagal"}).`}
          </div>
        )}
      </div>

      <div className="cw-actions">
        <button type="button" className="cw-btn-run" onClick={runSamples} disabled={!!busy}>
          <Ic name="play" size={10} fill /> {busy === "run" ? "Menjalankan..." : "Jalankan Kode"}
        </button>
        <button type="button" className="cw-btn-submit" onClick={submit} disabled={!!busy || ended}>
          <Ic name="send" size={12} /> {busy === "submit" ? "Menilai..." : "Submit Jawaban Final"}
        </button>
      </div>
    </section>
  );
}

/* ---------- Kelola kompetisi (pembuat saja) ----------
   Belum mulai / berjalan: bisa diedit. Hapus: permanen bila belum ada submission,
   selain itu dibatalkan (riwayat tetap ada). Selesai/batal: dikunci. */
function OwnerActions({ comp, reload }) {
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editable = comp.state === "upcoming" || comp.state === "running";
  if (!editable) return null;

  // Belum mulai = pasti belum ada submission -> hapus permanen. Berjalan -> server memutuskan.
  const upcoming = comp.state === "upcoming";

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await deleteCompetition(comp.slug);
      if (res.deleted) {
        navigate("/kompetisi", { replace: true, state: { flash: `Kompetisi “${comp.title}” dihapus.` } });
      } else {
        setConfirm(false);
        reload();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cw-owner" aria-label="Kelola kompetisi">
      <span className="cw-label">Kelola</span>
      {confirm ? (
        <>
          <span className="cw-owner-q">
            {upcoming
              ? "Hapus kompetisi ini secara permanen?"
              : "Hapus kompetisi ini? Kalau sudah ada submission, kompetisi dibatalkan (riwayat tetap ada, hadiah tidak dibagikan)."}
          </span>
          <button type="button" className="cw-owner-btn is-danger" onClick={remove} disabled={busy}>
            {busy ? "Memproses..." : "Ya, hapus"}
          </button>
          <button type="button" className="cw-owner-btn" onClick={() => setConfirm(false)} disabled={busy}>
            Batal
          </button>
        </>
      ) : (
        <>
          <Link to={`/kompetisi/${comp.slug}/edit`} className="cw-owner-btn">
            Edit
          </Link>
          <button type="button" className="cw-owner-btn is-danger-ghost" onClick={() => setConfirm(true)}>
            Hapus
          </button>
        </>
      )}
      {error && (
        <p className="cw-owner-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- Ruang pengerjaan ---------- */
function Workspace({ comp, reload }) {
  const target = comp.state === "upcoming" ? comp.starts_at : comp.state === "running" ? comp.ends_at : null;
  // Waktu habis di sisi browser (sebelum data terbaru dari server datang).
  const [timeUp, setTimeUp] = useState(false);
  const cancelled = comp.state === "cancelled";
  const ended = comp.state === "finished" || cancelled || timeUp;
  const flash = useLocation().state?.flash;
  // Saat hitung mundur habis: kompetisi mulai (soal muncul) atau selesai -> muat ulang.
  const onCountdownEnd = useCallback(() => {
    if (comp.state === "running") setTimeUp(true);
    reload();
  }, [comp.state, reload]);
  const [index, setIndex] = useState(0);
  const [boardKey, setBoardKey] = useState(0); // naik setelah submit -> papan dimuat ulang
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  const join = async () => {
    setJoining(true);
    setJoinError("");
    try {
      await joinCompetition(comp.slug);
      reload();
      setBoardKey((k) => k + 1);
    } catch (err) {
      setJoinError(err.message);
    } finally {
      setJoining(false);
    }
  };

  const onSubmitted = () => {
    reload();
    setBoardKey((k) => k + 1);
  };
  const inviteLink = comp.invite_code ? `${window.location.origin}/kompetisi/gabung/${comp.invite_code}` : "";

  const problems = comp.problems ?? [];
  const problem = problems[index];

  return (
    <main className="cw-main">
      {/* ---------- Header ---------- */}
      <header className="cw-head">
        <div>
          <span className={"cw-live" + (ended ? " is-ended" : "")}>
            <i /> {cancelled ? "Dibatalkan" : ended ? "Selesai" : comp.state === "upcoming" ? "Segera Dimulai" : "Sedang Berlangsung"}
          </span>
          {flash && (
            <p className="cw-flash" role="status">
              {flash}
            </p>
          )}
          {cancelled && (
            <p className="cw-notice" role="note">
              Kompetisi ini dibatalkan pembuatnya: submission tidak diterima lagi dan hadiah XP tidak dibagikan.
            </p>
          )}
          <h1 className="cw-title">{comp.title}</h1>
          <p className="cw-desc">{comp.subtitle}</p>
          <p className="cw-meta">
            {comp.participant_count.toLocaleString("id-ID")} peserta • {comp.access === "private" ? "Private" : "Publik"}
            {comp.joined && " • kamu sudah terdaftar"}
          </p>
          {!comp.joined && !ended && (
            <div className="cw-join">
              <button type="button" className="cw-btn-submit" onClick={join} disabled={joining}>
                {joining ? "Mendaftar..." : "Ikuti Kompetisi"}
              </button>
              <span>Daftar dulu supaya namamu muncul di papan peringkat.</span>
            </div>
          )}
          {joinError && <p className="cw-notice">{joinError}</p>}
          {comp.invite_code && (
            <div className="cw-invite" aria-label="Kode undangan">
              <span className="cw-label">Kode Undangan</span>
              <strong>{comp.invite_code}</strong>
              <CopyButton text={comp.invite_code} label="Salin kode" className="cw-copy" />
              <CopyButton text={inviteLink} label="Salin link" className="cw-copy" />
            </div>
          )}
          {comp.is_owner && isAdmin() && <OwnerActions comp={comp} reload={reload} />}
        </div>

        <div className="cw-head-stats">
          <div className="cw-box">
            <span className="cw-label">{comp.state === "upcoming" ? "Dimulai Dalam" : "Sisa Waktu"}</span>
            <Countdown
              key={target}
              target={target}
              onEnd={target ? onCountdownEnd : undefined}
              className="cw-timer"
              before={
                <>
                  <Ic name="clock" size={15} />{" "}
                </>
              }
            />
          </div>
          <div className="cw-box">
            {comp.prize_pool != null ? (
              <>
                <span className="cw-label">Total Hadiah Pool</span>
                <strong className="cw-prize">{formatRupiah(comp.prize_pool)}</strong>
                {comp.reward_note && <span className="cw-prize-note">{comp.reward_note}</span>}
              </>
            ) : (
              <>
                <span className="cw-label">Hadiah per Peringkat</span>
                {comp.prizes.length > 0 ? (
                  <ol className="cw-prizes">
                    {comp.prizes.map((p) => (
                      <li key={p.rank}>
                        <b>#{p.rank}</b> {p.xp.toLocaleString("id-ID")} XP{p.note && <small> • {p.note}</small>}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <strong className="cw-prize">—</strong>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      <div className="cw-grid">
        {/* ---------- Aturan & soal ---------- */}
        <aside className="cw-panel cw-left" aria-label="Aturan dan soal">
          <div className="cw-rules">
            <h2>Aturan Kompetisi</h2>
            {comp.description && <p>{comp.description}</p>}
            {comp.rules.length > 0 ? (
              <ul>
                {comp.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : (
              <p>Belum ada aturan.</p>
            )}
            {comp.scoring_rules.length > 0 && (
              <details>
                <summary>Sistem Penilaian (maks {comp.max_score.toLocaleString("id-ID")} pts)</summary>
                <ul>
                  {comp.scoring_rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>

          {problem ? (
            <>
              <nav className="cw-chips" aria-label="Pilih soal">
                {problems.map((p, i) => (
                  <button
                    key={p.label}
                    type="button"
                    className={"cw-chip-btn" + (i === index ? " is-active" : "") + (p.solved ? " is-done" : "")}
                    aria-current={i === index ? "true" : undefined}
                    aria-label={"Soal " + p.label + (p.solved ? ", selesai" : "")}
                    onClick={() => setIndex(i)}
                  >
                    {p.solved ? "✓ " : ""}S{p.label}
                  </button>
                ))}
              </nav>

              <section className="cw-problem" aria-label="Soal kompetisi">
                <span className="cw-label">
                  Soal {problem.label} • {problem.points.toLocaleString("id-ID")} pts
                </span>
                <div className="cw-statement">
                  <strong>{problem.title}</strong>
                  <p>{problem.description}</p>
                  {problem.input_format && (
                    <p>
                      <b>Masukan:</b> {problem.input_format}
                    </p>
                  )}
                  {problem.output_format && (
                    <p>
                      <b>Keluaran:</b> {problem.output_format}
                    </p>
                  )}
                  {problem.constraints.length > 0 && (
                    <p>
                      <b>Batasan:</b> {problem.constraints.join("; ")}
                    </p>
                  )}
                </div>
              </section>

              {problem.samples.map((s, i) => (
                <Sample key={problem.label + "-" + i} n={i + 1} sample={s} />
              ))}
            </>
          ) : (
            <p className="cw-empty">
              {comp.state === "upcoming"
                ? "Soal akan muncul saat kompetisi dimulai."
                : "Soal belum ditambahkan untuk kompetisi ini."}
            </p>
          )}
        </aside>

        {/* ---------- Editor ---------- */}
        {problem ? (
          <Solver key={problem.label} comp={comp} problem={problem} ended={ended} onSubmitted={onSubmitted} />
        ) : (
          <section className="cw-ide cw-ide-empty" aria-label="Editor kode">
            <p>Editor akan aktif setelah soal tersedia.</p>
          </section>
        )}

        {/* ---------- Peringkat ---------- */}
        <LiveStandings slug={comp.slug} refreshKey={boardKey} />
      </div>
    </main>
  );
}

/* ---------- Pembungkus: ambil kompetisi dari URL ---------- */
export default function CompetitionWorkspace() {
  const { slug } = useParams();
  const { data, error, reload } = useApi(() => getCompetition(slug), [slug]);
  useTitle(data?.title ?? "Kompetisi");
  return (
    <div className="cw-page">
      <Navbar active="kompetisi" />
      {data ? (
        <Workspace key={slug} comp={data} reload={reload} />
      ) : (
        <PageState error={error} onRetry={reload} backTo="/kompetisi" backLabel="Kembali ke Kompetisi" />
      )}
      <Footer className="cw-footer" />
    </div>
  );
}

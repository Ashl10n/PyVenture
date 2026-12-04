import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import { completeSection, getStage, getStageModule, saveNote } from "../lib/api.js";
import { DIFFICULTY, stageProgress } from "../lib/learning.js";
import { useApi } from "../lib/useApi.js";
import "./modulepage.css";
import Footer from "../components/Footer.jsx";
import { useTitle } from "../lib/useTitle.js";

const DocIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </svg>
);

const BackIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

export default function ModulePage() {
  const { slug } = useParams();
  const { data, error, reload } = useApi(
    () => Promise.all([getStageModule(slug), getStage(slug)]),
    [slug],
  );
  useTitle(data?.[1]?.title ?? "Modul");
  return (
    <div className="mod-page">
      <Navbar active="modul" />
      {data ? (
        // key: tab & materi terpilih kembali ke awal saat pindah modul
        <ModuleView key={slug} module={data[0]} stage={data[1]} reload={reload} />
      ) : (
        <PageState error={error} onRetry={reload} backTo="/modul" backLabel="Kembali ke Modul" />
      )}
      <Footer className="mod-footer" />
    </div>
  );
}

function ModuleView({ module, stage, reload }) {
  const sections = module.sections;
  const [tab, setTab] = useState("materi");
  const [index, setIndex] = useState(() => Math.max(0, sections.findIndex((s) => !s.done)));
  const { total, done, pct } = stageProgress(stage);

  const current = sections[index];
  const isLast = index === sections.length - 1;

  const goNext = async () => {
    if (!current.done) {
      await completeSection(current.id).catch(() => {});
      reload();
    }
    if (isLast) setTab("tantangan");
    else setIndex(index + 1);
  };

  return (
    <main className="mod-main">
      <Link to="/modul" className="mod-back">
        <BackIcon /> Kembali ke Modul
      </Link>

      <div className="mod-wrap">
        {/* ---------- Header modul ---------- */}
        <header className="mod-head">
          <span className="mod-icon">
            <DocIcon />
          </span>
          <div className="mod-head-body">
            <h1 className="mod-name">
              {stage.module_number}. {stage.title}
            </h1>
            <p className="mod-desc">{stage.description}</p>
            <div className="mod-progress">
              <div
                className="mod-bar"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-label={"Progres " + stage.title}
              >
                <span style={{ width: pct + "%" }} />
              </div>
              <span className="mod-count">
                {done}/{total} langkah selesai • {stage.total_minutes} menit
              </span>
            </div>
          </div>
        </header>

        {stage.learning_objectives.length > 0 && (
          <details className="mod-goals">
            <summary>Tujuan Pembelajaran</summary>
            <ol>
              {stage.learning_objectives.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ol>
          </details>
        )}

        {/* ---------- Tab ---------- */}
        <div className="mod-tabs" role="tablist" aria-label="Isi modul">
          {[
            ["materi", "Materi"],
            ["tantangan", "Kuis & Tantangan"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={"mod-tab-" + id}
              aria-selected={tab === id}
              aria-controls="mod-panel"
              className={tab === id ? "is-active" : ""}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div id="mod-panel" role="tabpanel" aria-labelledby={"mod-tab-" + tab}>
          {tab === "tantangan" ? (
            <ChallengeList stage={stage} />
          ) : sections.length > 0 ? (
            <div className="mod-layout">
              {/* Daftar materi */}
              <nav className="mod-side" aria-label="Daftar materi">
                <ul>
                  {sections.map((m, i) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        className={i === index ? "is-active" : ""}
                        aria-current={i === index ? "true" : undefined}
                        onClick={() => setIndex(i)}
                      >
                        {m.done ? "✓ " : `${i + 1}. `}
                        {m.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* Isi materi */}
              <article className="mod-content">
                <h2 className="mod-content-title">
                  {index + 1}. {current.title}
                </h2>
                <div className="mod-md">
                  <Markdown remarkPlugins={[remarkGfm]}>{current.content}</Markdown>
                </div>

                <NoteBox key={current.id} section={current} />

                <button type="button" className="mod-next" onClick={goNext}>
                  {isLast ? "Selesai, lanjut ke Kuis" : "Tandai selesai & lanjut"} &gt;
                </button>
              </article>
            </div>
          ) : (
            <section className="mod-content" aria-label="Materi">
              <h2 className="mod-content-title">Materi belum tersedia</h2>
              <p className="mod-content-desc">Materi untuk modul ini sedang disiapkan.</p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

/* Catatan pribadi per sub-materi (disimpan di server). */
function NoteBox({ section }) {
  const [note, setNote] = useState(section.note);
  const [status, setStatus] = useState("");

  const save = async () => {
    setStatus("Menyimpan...");
    try {
      await saveNote(section.id, note);
      setStatus("Tersimpan");
    } catch (err) {
      setStatus(err.message);
    }
  };

  return (
    <div className="mod-note">
      <label htmlFor={"note-" + section.id}>Catatan kamu</label>
      <textarea
        id={"note-" + section.id}
        value={note}
        maxLength={5000}
        onChange={(e) => {
          setNote(e.target.value);
          setStatus("");
        }}
        placeholder="Tulis ringkasan atau hal penting dari materi ini..."
      />
      <div className="mod-note-bar">
        <span aria-live="polite">{status}</span>
        <button type="button" onClick={save} disabled={note === section.note && status !== ""}>
          Simpan
        </button>
      </div>
    </div>
  );
}

/* Kartu kuis (syarat) + daftar tantangan modul. */
function ChallengeList({ stage }) {
  const quizOpen = stage.quiz_required && !stage.quiz_passed;
  return (
    <section className="mod-content mod-quiz" aria-label="Kuis dan tantangan">
      <h2 className="mod-content-title">Kuis {stage.title}</h2>
      {stage.quiz_required ? (
        <div className={"mod-quiz-card" + (stage.quiz_passed ? " is-done" : "")}>
          <p className="mod-content-desc">
            {stage.quiz_passed
              ? "Kuis sudah lulus. Tantangan coding modul ini terbuka."
              : "Lulus kuis untuk membuka tantangan coding."}
          </p>
          {quizOpen ? (
            <Link to={`/modul/${stage.slug}/kuis`} className="mod-quiz-go">
              Kerjakan Kuis
            </Link>
          ) : (
            <span className="mod-quiz-done">Lulus</span>
          )}
        </div>
      ) : (
        <p className="mod-content-desc">Modul ini tidak punya kuis.</p>
      )}

      <h2 className="mod-content-title mod-sub-title">Tantangan Coding</h2>
      <p className="mod-content-desc">
        Selesaikan semua tantangan secara berurutan untuk membuka modul berikutnya. Kalau submit
        pertama salah, poin tantangan itu berkurang (lihat keterangan di halaman tantangan).
      </p>

      <ol className="mod-quiz-list">
        {stage.exercises.map((q) => (
          <li key={q.slug} className={"is-" + q.state}>
            <span className="mod-quiz-no">{q.code}</span>
            <span className="mod-quiz-name">
              {q.title}
              <small>
                {DIFFICULTY[q.difficulty]} • {q.xp} poin • ±{q.estimated_minutes} menit
              </small>
            </span>
            {q.state === "done" ? (
              <Link to={"/quest/" + q.slug} className="mod-quiz-done">
                Selesai (+{q.points})
              </Link>
            ) : q.state === "current" ? (
              <Link to={"/quest/" + q.slug} className="mod-quiz-go">
                Kerjakan
              </Link>
            ) : (
              <span className="mod-quiz-locked">Terkunci</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

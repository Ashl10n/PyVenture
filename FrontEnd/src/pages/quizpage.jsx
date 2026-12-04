import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import { getQuizStatus, getStage, startQuiz, submitQuiz } from "../lib/api.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./quizpage.css";

/* Kuis modul: pilihan ganda, checkbox (pilih semua yang benar), dan susun urutan (drag & drop).
   Soal diundi server; kunci jawaban baru dikirim setelah dikumpulkan. */
export default function QuizPage() {
  const { slug } = useParams();
  const { data, error, reload } = useApi(() => Promise.all([getStage(slug), getQuizStatus(slug)]), [slug]);
  useTitle(data?.[0]?.title ? `Kuis · ${data[0].title}` : "Kuis");

  return (
    <div className="quiz-page">
      <Navbar active="modul" />
      <main className="quiz-main">
        <Link to={"/modul/" + slug} className="quiz-back">
          ← Kembali ke Modul
        </Link>
        {data ? (
          <QuizView key={slug} stage={data[0]} status={data[1]} reload={reload} />
        ) : (
          <PageState error={error} onRetry={reload} backTo="/modul" backLabel="Kembali ke Modul" />
        )}
      </main>
    </div>
  );
}

function QuizView({ stage, status, reload }) {
  const [attempt, setAttempt] = useState(null); // { attempt_id, questions }
  const [answers, setAnswers] = useState({}); // questionId -> optionId | [optionId, ...]
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const begin = async () => {
    setBusy(true);
    setError("");
    try {
      setAttempt(await startQuiz(stage.slug));
      setAnswers({});
      setResult(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setResult(await submitQuiz(attempt.attempt_id, answers));
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <header className="quiz-head">
      <span className="quiz-mono">Modul {stage.module_number} • Kuis</span>
      <h1>{stage.title}</h1>
      <p>
        {status.question_count} soal campuran: pilihan ganda, pilih semua yang benar (checkbox), dan susun
        urutan (drag &amp; drop). Lulus jika benar minimal {status.pass_min}; soal checkbox dan susun urutan
        dianggap benar jika seluruh jawabannya tepat. Setiap jawaban benar bernilai 2 poin. Percobaan tidak
        dibatasi;{" "}
        {status.bank_size > status.question_count
          ? "soal diambil acak dari bank soal setiap mencoba lagi."
          : "urutan soal diacak setiap mencoba lagi."}
      </p>
    </header>
  );

  // Sudah lulus (dan tidak sedang melihat hasil percobaan barusan)
  if (status.passed && !result) {
    return (
      <section className="quiz-card">
        {header}
        <div className="quiz-summary is-pass">
          <strong>Kuis sudah lulus</strong>
          <span>
            {status.correct_count} benar • +{status.score} poin
          </span>
        </div>
        <Link to="/quest" className="quiz-btn">
          Lanjut ke Tantangan Coding
        </Link>
      </section>
    );
  }

  if (result) {
    const byId = Object.fromEntries(result.answers.map((a) => [a.question_id, a]));
    return (
      <section className="quiz-card">
        {header}
        <div className={"quiz-summary " + (result.passed ? "is-pass" : "is-fail")} role="status">
          <strong>{result.passed ? "Selamat, kamu lulus!" : "Belum lulus"}</strong>
          <span>
            {result.correct_count}/{result.total} benar (minimal {result.pass_min})
            {result.passed && ` • +${result.score} poin`}
          </span>
          {result.new_badges?.length > 0 && <span>Badge baru: {result.new_badges.join(", ")}</span>}
        </div>

        <ol className="quiz-list">
          {attempt.questions.map((q) => {
            const a = byId[q.id];
            return (
              <li key={q.id} className={a.is_correct ? "is-correct" : "is-wrong"}>
                <Question q={q} />
                <Review q={q} a={a} />
                <p className="quiz-explain">{a.explanation}</p>
              </li>
            );
          })}
        </ol>

        {result.passed ? (
          <Link to="/quest" className="quiz-btn">
            Lanjut ke Tantangan Coding
          </Link>
        ) : (
          <button type="button" className="quiz-btn" onClick={begin} disabled={busy}>
            {busy ? "Menyiapkan soal..." : "Coba Lagi"}
          </button>
        )}
        {error && <p className="quiz-error" role="alert">{error}</p>}
      </section>
    );
  }

  if (!attempt) {
    return (
      <section className="quiz-card">
        {header}
        {status.attempts > 0 && <p className="quiz-note">Percobaan sebelumnya: {status.attempts}x.</p>}
        <button type="button" className="quiz-btn" onClick={begin} disabled={busy}>
          {busy ? "Menyiapkan soal..." : status.open_attempt_id ? "Lanjutkan Kuis" : "Mulai Kuis"}
        </button>
        {error && <p className="quiz-error" role="alert">{error}</p>}
      </section>
    );
  }

  const setAnswer = (qid, value) => setAnswers((prev) => ({ ...prev, [qid]: value }));
  const answered = attempt.questions.filter((q) => isAnswered(q, answers[q.id])).length;
  return (
    <form className="quiz-card" onSubmit={send}>
      {header}
      <ol className="quiz-list">
        {attempt.questions.map((q) => (
          <li key={q.id}>
            <fieldset>
              <legend>
                <Question q={q} />
              </legend>
              {q.kind === "order" ? (
                <OrderList q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
              ) : q.kind === "multiple" ? (
                <MultiChoice q={q} value={answers[q.id] ?? []} onChange={(v) => setAnswer(q.id, v)} />
              ) : (
                <SingleChoice q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      <button type="submit" className="quiz-btn" disabled={busy || answered < attempt.questions.length}>
        {busy ? "Menilai..." : `Kumpulkan Jawaban (${answered}/${attempt.questions.length})`}
      </button>
      {error && <p className="quiz-error" role="alert">{error}</p>}
    </form>
  );
}

/* Jawaban per jenis soal: single = id pilihan, multiple = [id, ...], order = [id, ...] (urutan).
   Soal susun urutan baru dianggap dijawab setelah urutannya diubah minimal sekali
   (urutan awal dari server tidak pernah langsung benar). */
function isAnswered(q, v) {
  if (q.kind === "multiple" || q.kind === "order") return Array.isArray(v) && v.length > 0;
  return v != null;
}

const KIND_HINT = {
  single: "Pilih satu jawaban",
  multiple: "Pilih semua jawaban yang benar",
  order: "Seret (atau pakai tombol ▲▼) untuk menyusun urutan yang benar",
};

function SingleChoice({ q, value, onChange }) {
  return (
    <ul className="quiz-options">
      {q.options.map((o) => (
        <li key={o.id}>
          <label className={value === o.id ? "is-chosen" : ""}>
            <input type="radio" name={"q" + q.id} checked={value === o.id} onChange={() => onChange(o.id)} />
            <b>{o.label}.</b> <span className="quiz-opt-text">{o.content}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function MultiChoice({ q, value, onChange }) {
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <ul className="quiz-options">
      {q.options.map((o) => (
        <li key={o.id}>
          <label className={value.includes(o.id) ? "is-chosen" : ""}>
            <input type="checkbox" checked={value.includes(o.id)} onChange={() => toggle(o.id)} />
            <b>{o.label}.</b> <span className="quiz-opt-text">{o.content}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/* Susun urutan: drag & drop (mouse) + tombol naik/turun (keyboard & layar sentuh). */
function OrderList({ q, value, onChange }) {
  const order = value ?? q.options.map((o) => o.id);
  const byId = Object.fromEntries(q.options.map((o) => [o.id, o]));
  const [dragFrom, setDragFrom] = useState(null);
  const [over, setOver] = useState(null);
  const [announce, setAnnounce] = useState("");

  const move = (from, to) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
    setAnnounce(`Dipindah ke urutan ${to + 1}.`);
  };

  return (
    <>
      <ol className={"quiz-order" + (dragFrom !== null ? " is-dragging" : "")}>
        {order.map((id, i) => (
          <li
            key={id}
            draggable
            className={(dragFrom === i ? "is-drag" : "") + (over === i && dragFrom !== i ? " is-over" : "")}
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", String(id)); // wajib di Firefox agar drag jalan
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (over !== i) setOver(i);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null) move(dragFrom, i);
              setDragFrom(null);
              setOver(null);
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setOver(null);
            }}
          >
            <span className="quiz-grip" aria-hidden="true">
              ⋮⋮
            </span>
            <span className="quiz-order-no">{i + 1}</span>
            <code className="quiz-line">{byId[id].content}</code>
            <span className="quiz-order-btns">
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Naikkan langkah ${i + 1}`}>
                ▲
              </button>
              <button
                type="button"
                onClick={() => move(i, i + 1)}
                disabled={i === order.length - 1}
                aria-label={`Turunkan langkah ${i + 1}`}
              >
                ▼
              </button>
            </span>
          </li>
        ))}
      </ol>
      {!value && <p className="quiz-order-note">Urutan di atas masih acak. Geser minimal satu langkah untuk menjawab.</p>}
      <span className="quiz-sr" aria-live="polite">
        {announce}
      </span>
    </>
  );
}

/* Pembahasan setelah dikumpulkan. */
function Review({ q, a }) {
  const byId = Object.fromEntries(q.options.map((o) => [o.id, o]));
  const chosen = a.chosen_option_ids ?? [a.chosen_option_id];
  const correct = a.correct_option_ids ?? [a.correct_option_id];

  if (q.kind === "order") {
    return (
      <div className="quiz-order-review">
        <div>
          <span className="quiz-mono">Urutanmu</span>
          <ol className="quiz-order is-review">
            {chosen.map((id, i) => (
              <li key={id} className={id === correct[i] ? "is-answer" : "is-chosen"}>
                <span className="quiz-order-no">{i + 1}</span>
                <code className="quiz-line">{byId[id]?.content}</code>
                <span className="quiz-mark">{id === correct[i] ? "✓" : "✗"}</span>
              </li>
            ))}
          </ol>
        </div>
        {!a.is_correct && (
          <div>
            <span className="quiz-mono">Urutan benar</span>
            <ol className="quiz-order is-review">
              {correct.map((id, i) => (
                <li key={id} className="is-answer">
                  <span className="quiz-order-no">{i + 1}</span>
                  <code className="quiz-line">{byId[id]?.content}</code>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    );
  }

  return (
    <ul className="quiz-options is-review">
      {q.options.map((o) => {
        const isKey = correct.includes(o.id);
        const picked = chosen.includes(o.id);
        const cls = isKey ? "is-answer" : picked ? "is-chosen" : "";
        const tag =
          q.kind === "multiple" && isKey && !picked ? "terlewat" : picked ? (isKey ? "pilihanmu ✓" : "pilihanmu ✗") : "";
        return (
          <li key={o.id} className={cls}>
            <b>{o.label}.</b> <span className="quiz-opt-text">{o.content}</span>
            {tag && <span className="quiz-tag">{tag}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function Question({ q }) {
  const kind = q.kind ?? "single";
  return (
    <>
      <span className={"quiz-kind is-" + kind}>{KIND_HINT[kind] ?? KIND_HINT.single}</span>
      <span className="quiz-q">
        {q.position}. {q.question}
      </span>
      {q.code_snippet && <pre className="quiz-code">{q.code_snippet}</pre>}
    </>
  );
}

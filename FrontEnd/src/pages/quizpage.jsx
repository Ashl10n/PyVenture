import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import { getQuizStatus, getStage, startQuiz, submitQuiz } from "../lib/api.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./quizpage.css";

/* Kuis pilihan ganda modul. Soal diundi server; kunci jawaban baru dikirim setelah dikumpulkan. */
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
  const [answers, setAnswers] = useState({}); // questionId -> optionId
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
        {status.question_count} soal pilihan ganda, lulus jika benar minimal {status.pass_min}. Setiap jawaban
        benar bernilai 2 poin. Percobaan tidak dibatasi;{" "}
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
                <ul className="quiz-options is-review">
                  {q.options.map((o) => (
                    <li
                      key={o.id}
                      className={
                        o.id === a.correct_option_id ? "is-answer" : o.id === a.chosen_option_id ? "is-chosen" : ""
                      }
                    >
                      <b>{o.label}.</b> {o.content}
                    </li>
                  ))}
                </ul>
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

  const answered = attempt.questions.filter((q) => answers[q.id]).length;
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
              <ul className="quiz-options">
                {q.options.map((o) => (
                  <li key={o.id}>
                    <label className={answers[q.id] === o.id ? "is-chosen" : ""}>
                      <input
                        type="radio"
                        name={"q" + q.id}
                        checked={answers[q.id] === o.id}
                        onChange={() => setAnswers({ ...answers, [q.id]: o.id })}
                      />
                      <b>{o.label}.</b> {o.content}
                    </label>
                  </li>
                ))}
              </ul>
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

function Question({ q }) {
  return (
    <>
      <span className="quiz-q">
        {q.position}. {q.question}
      </span>
      {q.code_snippet && <pre className="quiz-code">{q.code_snippet}</pre>}
    </>
  );
}

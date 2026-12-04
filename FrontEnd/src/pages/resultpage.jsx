import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import ExpeditionTrail from "../components/ExpeditionTrail.jsx";
import TestCaseCards from "../components/TestCaseCards.jsx";
import { moduleSceneFor, sceneFor } from "../lib/scenes.js";
import { useTitle } from "../lib/useTitle.js";
import "./resultpage.css";

const TrophyIcon = () => (
  <svg width="46" height="46" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 3h10v6a5 5 0 0 1-10 0z" fill="currentColor" />
    <path
      d="M7 5H4v1a4 4 0 0 0 4 4M17 5h3v1a4 4 0 0 1-4 4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path d="M12 14v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <rect x="8" y="18" width="8" height="2.5" rx="1" fill="currentColor" />
  </svg>
);

const BoltIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#1d273d" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
  </svg>
);

const MedalIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 2h10l-3 7h-4z" fill="#1d273d" />
    <circle cx="12" cy="15" r="6" fill="#1d273d" />
    <path d="M12 11.800l1 2 2.200.3-1.600 1.500.4 2.200-2-1.100-2 1.100.4-2.200-1.600-1.500 2.200-.3z" fill="#aab5de" />
  </svg>
);

/* Hasil submit dari server (dikirim lewat state navigasi oleh halaman editor). */
export default function ResultPage() {
  useTitle("Hasil Submit");
  const { slug } = useParams();
  const { state } = useLocation();
  const questPath = "/quest/" + slug;
  if (!state?.result) return <Navigate to={questPath} replace />;

  const { result, title, xp, stageSlug, difficulty, penaltyPercent = 30 } = state;
  // Jalur modul: pos = tantangan modul (snapshot sebelum submit ini), puncak = modul selesai.
  const scene = state.stageTitle
    ? moduleSceneFor({ stageTitle: state.stageTitle, stageSlug, difficulty })
    : sceneFor({ title, stageSlug, slug, difficulty });
  const isSuccess = result.status === "accepted";
  const progress = result.progress;
  const modulPath = stageSlug ? "/modul/" + stageSlug : "/modul";
  const reducedPoints = Math.floor((xp * (100 - penaltyPercent)) / 100);

  return (
    <div className="result-page">
      <main className="result-stage">
        <div className="result-trail">
          <ExpeditionTrail
            compact
            stops={state.stops}
            current={state.stopIndex}
            mode={{ id: 1, type: "final", result }}
            scene={scene}
            summitText={`${scene.place} tercapai! Semua tantangan${state.bab ? ` Modul ${state.bab}` : ""} selesai. +${progress?.points_awarded ?? 0} XP`}
          />
        </div>

        <div className="result-card">
          <div className="result-trophy">
            <TrophyIcon />
          </div>

          {isSuccess ? (
            <>
              <h1 className="result-title">Selamat!</h1>
              <p className="result-sub">
                {result.newly_solved
                  ? `Kamu berhasil menyelesaikan "${title}"${result.first_try ? " di percobaan pertama" : ""}.`
                  : `Tantangan "${title}" sudah pernah kamu selesaikan, jadi poin tidak bertambah.`}
              </p>
              {result.feedback && <p className="result-feedback">{result.feedback}</p>}

              <div className="result-rewards">
                <div className="result-reward">
                  <BoltIcon />
                  <strong>+{result.newly_solved ? (progress?.points_awarded ?? 0) : 0}</strong>
                  <span>{result.newly_solved && !result.first_try ? `Poin (−${penaltyPercent}%)` : "Poin"}</span>
                </div>
                <div className="result-reward">
                  <MedalIcon />
                  <strong>Badge</strong>
                  <span>{result.new_badges?.length ? result.new_badges.join(", ") : "Belum ada badge baru"}</span>
                </div>
              </div>

              {result.results?.length > 0 && (
                <details className="result-details">
                  <summary>Lihat detail test case ({result.passed}/{result.total} lolos)</summary>
                  <TestCaseCards results={result.results} />
                </details>
              )}
            </>
          ) : (
            <>
              <h1 className="result-title">Ups! Jawaban kamu belum tepat.</h1>
              <p className="result-sub">
                {progress?.solved
                  ? "Tantangan ini sudah selesai sebelumnya, poinmu tidak berubah."
                  : `Coba lagi sampai benar. Poin tantangan ini sekarang ${reducedPoints} (dari ${xp}).`}
              </p>

              {result.status === "rule_violation" ? (
                <ul className="result-rules">
                  {result.rule_errors.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : (
                <>
                  <p className="result-tc-title">
                    Hasil Test Case ({result.passed}/{result.total} lolos)
                  </p>
                  <TestCaseCards results={result.results} />
                </>
              )}
              {result.feedback && <p className="result-feedback">{result.feedback}</p>}
            </>
          )}
        </div>

        {isSuccess ? (
          <div className="result-actions">
            <Link to="/quest" className="result-btn">Lanjut ke Soal Berikutnya</Link>
            <Link to={modulPath} className="result-btn">
              Kembali ke Modul
            </Link>
          </div>
        ) : (
          <div className="result-actions is-row">
            <Link to={questPath} className="result-btn is-half">Coba Lagi</Link>
            <Link to={questPath + "/pembahasan"} state={{ results: result.results }} className="result-btn is-half">
              Lihat Pembahasan
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

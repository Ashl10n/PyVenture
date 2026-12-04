import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import { getMap } from "../lib/api.js";
import { stageProgress } from "../lib/learning.js";
import { useApi } from "../lib/useApi.js";
import "./learningpage.css";
import Footer from "../components/Footer.jsx";
import { useTitle } from "../lib/useTitle.js";

const DocIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </svg>
);

const ShieldLockIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" fill="#fff" />
    <rect x="8.5" y="10.5" width="7" height="5.5" rx="1" fill="#283147" />
    <path d="M10 10.5V9a2 2 0 0 1 4 0v1.5" fill="none" stroke="#283147" strokeWidth="1.6" />
  </svg>
);

const PlayIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 3l15 9-15 9z" />
  </svg>
);

export default function LearningPage() {
  useTitle("Modul");
  const { data: levels, error, reload } = useApi(getMap, []);
  const stages = levels?.flatMap((l) => l.stages) ?? [];

  return (
    <div className="learn-page">
      <Navbar active="modul" />

      <main className="learn-main">
        <h1 className="learn-title">Modul Pembelajaran</h1>

        {!levels ? (
          <PageState error={error} onRetry={reload} />
        ) : (
          <ul className="learn-list">
            {stages.map((m) => {
              const locked = m.state === "locked";
              const { total, done, pct } = stageProgress(m);
              return (
                <li className={"learn-card" + (locked ? " is-locked" : "")} key={m.slug}>
                  <span className="learn-icon">{locked ? <ShieldLockIcon /> : <DocIcon />}</span>

                  <div className="learn-body">
                    <h2 className="learn-name">
                      {m.module_number}. {m.title}
                    </h2>
                    <p className="learn-desc">{m.description}</p>

                    {locked ? (
                      <p className="learn-solved">Selesaikan modul sebelumnya untuk membuka modul ini.</p>
                    ) : (
                      <div className="learn-progress">
                        <div
                          className="learn-bar"
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin="0"
                          aria-valuemax="100"
                          aria-label={`Progres ${m.title}: ${done} dari ${total} langkah`}
                        >
                          <span style={{ width: pct + "%" }} />
                        </div>
                        <span className="learn-pct">{pct}%</span>
                      </div>
                    )}
                  </div>

                  {locked ? (
                    <span className="learn-play is-disabled" role="img" aria-label={m.title + " masih terkunci"}>
                      <PlayIcon />
                    </span>
                  ) : (
                    <Link to={"/modul/" + m.slug} className="learn-play" aria-label={"Buka " + m.title}>
                      <PlayIcon />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <Footer className="learn-footer" />
    </div>
  );
}

import { Link, useLocation, useParams } from "react-router-dom";
import PageState from "../components/PageState.jsx";
import { getSolution } from "../lib/api.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./pembahasanpage.css";

const STATUS = {
  passed: { label: "Sesuai", cls: "is-ok" },
  wrong_answer: { label: "Output Tidak Sesuai", cls: "is-bad" },
  runtime_error: { label: "Error", cls: "is-bad" },
  timeout: { label: "Waktu Habis", cls: "is-bad" },
  skipped: { label: "Tidak Dijalankan", cls: "is-bad" },
};

// Tampilkan whitespace apa adanya, tapi tandai output kosong
const show = (s) => {
  const t = String(s ?? "").replace(/\r/g, "").replace(/\n+$/, "");
  return t === "" ? "(kosong)" : t;
};

const lastLine = (s) => String(s).trim().split("\n").pop();

/* Pembahasan dari server: hanya terbuka setelah user pernah gagal submit atau sudah selesai. */
export default function PembahasanPage() {
  const { slug } = useParams();
  const { state } = useLocation();
  const questPath = "/quest/" + slug;
  const { data: sol, error } = useApi(() => getSolution(slug), [slug]);
  useTitle(sol?.title ? `Pembahasan · ${sol.title}` : "Pembahasan");

  // Hasil submit terakhir hanya ada jika datang dari halaman hasil
  const results = state?.results ?? [];

  return (
    <div className="pb-page">
      <main className="pb-stage">
        {!sol ? (
          <PageState error={error} backTo={questPath} backLabel="Kerjakan Tantangan" />
        ) : (
          <div className="pb-card">
            <h1 className="pb-pill">Lihat Pembahasan</h1>
            <p className="pb-quest">{sol.title}</p>

            <ol className="pb-list">
              {sol.tests.map((t) => {
                const r = results.find((x) => x.index === t.index);
                const st = r ? STATUS[r.status] ?? STATUS.wrong_answer : null;
                return (
                  <li key={t.index} className="pb-item">
                    <h2 className="pb-item-title">
                      Test Case {t.index}
                      {t.hidden ? " (tersembunyi)" : ""}:
                      {st && <span className={"pb-badge " + st.cls}>{st.label}</span>}
                    </h2>

                    <p className="pb-text">{t.description}</p>

                    {!t.hidden && (
                      <dl className="pb-io">
                        <div>
                          <dt>{t.mode === "function" ? "Pemanggilan" : "Input"}</dt>
                          <dd>
                            <pre>{show(t.input)}</pre>
                          </dd>
                        </div>
                        {t.expected !== undefined && (
                          <div>
                            <dt>{t.mode === "function" ? "Return Diharapkan" : "Output Diharapkan"}</dt>
                            <dd>
                              <pre>{show(t.expected)}</pre>
                            </dd>
                          </div>
                        )}
                        {r && (
                          <div className={r.status === "passed" ? "" : "is-bad"}>
                            <dt>{t.mode === "function" ? "Return Kamu" : "Output Kamu"}</dt>
                            <dd>
                              <pre>{r.error ? lastLine(r.error) : show(r.actual)}</pre>
                            </dd>
                          </div>
                        )}
                      </dl>
                    )}
                  </li>
                );
              })}
            </ol>

            <details className="pb-solution">
              <summary>Lihat Jawaban Benar</summary>
              <pre>{sol.code.trimEnd()}</pre>
              {sol.reason && <p>Alasan: {sol.reason}</p>}
              <p>Coba pahami dulu alurnya, lalu tulis ulang dengan kata-kata kamu sendiri.</p>
            </details>
          </div>
        )}

        <div className="pb-actions">
          <Link to={questPath} className="pb-btn">
            Coba Lagi
          </Link>
          <Link to="/modul" className="pb-btn">
            Kembali ke Modul
          </Link>
        </div>
      </main>
    </div>
  );
}

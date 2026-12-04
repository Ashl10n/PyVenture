import "./TestCaseCards.css";

/* Kartu hasil per test case: input, harapan vs hasil kamu (bagian yang berbeda disorot). */

const STATUS = {
  passed: { cls: "ok", label: "Lolos" },
  wrong_answer: { cls: "bad", label: "Hasil Berbeda" },
  runtime_error: { cls: "bad", label: "Error" },
  timeout: { cls: "warn", label: "Waktu Habis" },
  skipped: { cls: "skip", label: "Tidak Dijalankan" },
};

// Posisi karakter pertama yang berbeda
function firstDiff(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/* Hasil kamu per baris; baris yang berbeda dari harapan disorot mulai karakter pertama yang beda. */
function DiffLines({ actual, expected }) {
  const act = actual.replace(/\s+$/, "").split("\n");
  const exp = expected.replace(/\s+$/, "").split("\n");
  const rows = Math.max(act.length, exp.length);
  return (
    <pre className="tc-box">
      {Array.from({ length: rows }, (_, i) => {
        const a = act[i];
        const e = exp[i] ?? "";
        if (a === undefined) {
          return (
            <span key={i} className="tc-line is-missing">
              (baris kurang)
              {"\n"}
            </span>
          );
        }
        const ae = a.replace(/\s+$/, "");
        const ee = e.replace(/\s+$/, "");
        if (ae === ee) {
          return (
            <span key={i} className="tc-line">
              {a || " "}
              {"\n"}
            </span>
          );
        }
        const d = firstDiff(ae, ee);
        return (
          <span key={i} className="tc-line is-diff">
            {ae.slice(0, d)}
            <mark>{ae.slice(d) || "␣"}</mark>
            {"\n"}
          </span>
        );
      })}
    </pre>
  );
}

function Field({ label, children }) {
  return (
    <div className="tc-field">
      <span className="tc-field-label">{label}</span>
      {children}
    </div>
  );
}

export default function TestCaseCards({ results }) {
  return (
    <ol className="tc-list">
      {results.map((r) => {
        const st = STATUS[r.status] ?? STATUS.wrong_answer;
        const fn = r.mode === "function";
        const hasExpected = r.expected != null && r.expected !== "";
        const showDiff = r.status === "wrong_answer" && hasExpected && r.actual != null;
        return (
          <li key={r.index} className={"tc-card is-" + st.cls}>
            <div className="tc-head">
              <span className="tc-pos">
                Test {r.index}
                {r.hidden && <small> • tersembunyi</small>}
              </span>
              <span className="tc-chip">{st.label}</span>
            </div>

            {r.hidden ? (
              <p className="tc-note">
                Detail test tersembunyi dirahasiakan supaya jawaban tidak bisa dihafal.
                {r.status !== "passed" && r.status !== "skipped" && " Coba pikirkan input lain yang belum kamu uji."}
              </p>
            ) : (
              r.status !== "skipped" && (
                <div className="tc-body">
                  {r.input && (
                    <Field label={fn ? "Pemanggilan" : "Input"}>
                      <pre className="tc-box">{r.input}</pre>
                    </Field>
                  )}
                  <Field label={fn ? "Return diharapkan" : "Output diharapkan"}>
                    <pre className="tc-box">{hasExpected ? r.expected : r.description || "(sesuai pola)"}</pre>
                  </Field>
                  {r.actual != null && r.status !== "runtime_error" && (
                    <Field label={fn ? "Return kamu" : "Output kamu"}>
                      {showDiff ? <DiffLines actual={r.actual} expected={r.expected} /> : <pre className="tc-box">{r.actual || "(kosong)"}</pre>}
                    </Field>
                  )}
                </div>
              )
            )}

            {r.error && <pre className="tc-error">{r.error}</pre>}
          </li>
        );
      })}
    </ol>
  );
}

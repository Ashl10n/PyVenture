import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import CopyButton from "../components/CopyButton.jsx";
import PageState from "../components/PageState.jsx";
import { createCompetition, getProblemBank, updateCompetition } from "../lib/api.js";
import { slugify } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./competitionpage.css";
import "./competitioncreate.css";

/* Batas sama dengan validasi server (internal/competition/create.go). */
const LIMIT = { problems: 10, prizes: 10, rules: 20, testsPerCustom: 10, minPoints: 100, maxPoints: 5000, maxXP: 10000 };
const STEPS = ["Detail", "Jadwal", "Soal", "Hadiah"];
// Saat kompetisi berjalan hanya detail & perpanjangan waktu yang boleh diubah (server juga mengunci).
const LIVE_STEPS = ["Detail", "Jadwal"];
const DURATIONS = [
  { label: "1 jam", min: 60 },
  { label: "3 jam", min: 180 },
  { label: "24 jam", min: 1440 },
  { label: "7 hari", min: 10080 },
];
const DIFF_LABEL = { beginner: "Easy", intermediate: "Medium", advanced: "Hard" };

const freezeFor = (min) => Math.min(60, Math.floor(min / 2));

const humanDuration = (min) => {
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  return [d && `${d} hari`, h && `${h} jam`, m && `${m} menit`].filter(Boolean).join(" ") || "0 menit";
};

// Date -> nilai input datetime-local (jam lokal, dibulatkan ke menit)
const toLocalInput = (d) => {
  d = new Date(d);
  d.setSeconds(0, 0);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// nilai awal: 1 jam dari sekarang
const defaultStartLocal = () => toLocalInput(Date.now() + 60 * 60 * 1000);

// lebih dari 1 menit di masa lalu (dipanggil saat tombol diklik)
const isPast = (ms) => ms < Date.now() - 60 * 1000;

const formatDateTime = (iso) =>
  new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

let keySeq = 0;
const nextKey = () => ++keySeq;

/* ======================================================================== */

export default function CompetitionCreatePage() {
  useTitle("Buat Kompetisi");
  return <CompetitionForm />;
}

/* Form buat kompetisi, juga dipakai untuk edit (initial = data GET /api/competitions/:slug/edit). */
export function CompetitionForm({ initial }) {
  const editing = Boolean(initial);
  const live = initial?.state === "running";
  const steps = live ? LIVE_STEPS : STEPS;
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);

  // 1. Detail
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [rules, setRules] = useState(initial?.rules ?? ["Gunakan Python 3.", "Kerjakan setiap soal sesuai instruksi."]);
  const [access, setAccess] = useState(initial?.access ?? "public");

  // 2. Jadwal
  const [startNow, setStartNow] = useState(!editing);
  const [startLocal, setStartLocal] = useState(() => (initial ? toLocalInput(initial.starts_at) : defaultStartLocal()));
  const [duration, setDuration] = useState(initial?.duration_minutes ?? 180);
  const minDuration = live ? initial.duration_minutes : 15; // berjalan: hanya boleh diperpanjang

  // 3. Soal (saat edit, semua soal tampil sebagai soal bank; soal buatanmu sudah tersimpan di bank)
  const [problems, setProblems] = useState(() =>
    (initial?.problems ?? []).map((p) => ({
      key: nextKey(),
      kind: "bank",
      slug: p.exercise_slug,
      title: p.title,
      source: p.source,
      mode: p.mode,
      points: p.points,
    })),
  );

  // 4. Hadiah (XP wajib terus berkurang)
  const [prizes, setPrizes] = useState(
    initial?.prizes ?? [
      { xp: 500, note: "" },
      { xp: 300, note: "" },
      { xp: 150, note: "" },
    ],
  );

  const finalSlug = editing ? initial.slug : slug || slugify(title);

  /* ---------- Validasi per langkah (sama dengan server) ---------- */
  const stepError = (s) => {
    if (s === 0) {
      if (title.trim().length < 3) return "Judul minimal 3 karakter.";
      if (rules.filter((r) => r.trim()).length > LIMIT.rules) return `Aturan maksimal ${LIMIT.rules} baris.`;
    }
    if (s === 1) {
      if (!Number.isInteger(duration) || duration < 15) return "Durasi minimal 15 menit.";
      if (duration > 30 * 1440) return "Durasi maksimal 30 hari.";
      if (live && duration < minDuration)
        return `Kompetisi sedang berjalan: durasi hanya boleh diperpanjang (minimal ${humanDuration(minDuration)}).`;
      if (!startNow && !live) {
        const t = Date.parse(startLocal);
        if (Number.isNaN(t)) return "Isi waktu pembukaan.";
        if (isPast(t)) return "Waktu pembukaan tidak boleh di masa lalu.";
      }
    }
    if (s === 2) {
      if (problems.length === 0) return "Tambahkan minimal 1 soal dari bank atau tulis sendiri.";
      const bad = problems.findIndex((p) => !(p.points >= LIMIT.minPoints && p.points <= LIMIT.maxPoints));
      if (bad >= 0) return `Poin soal ${bad + 1} harus ${LIMIT.minPoints}-${LIMIT.maxPoints}.`;
    }
    if (s === 3) return prizeError(prizes);
    return "";
  };

  const goNext = () => {
    const e = stepError(step);
    setError(e);
    if (!e) setStep((s) => s + 1);
  };

  const goTo = (s) => {
    // boleh mundur bebas; maju hanya kalau langkah sebelumnya valid
    for (let i = 0; i < s; i++) {
      const e = stepError(i);
      if (e) {
        setStep(i);
        setError(e);
        return;
      }
    }
    setError("");
    setStep(s);
  };

  const submit = async () => {
    for (let i = 0; i < steps.length; i++) {
      const e = stepError(i);
      if (e) {
        setStep(i);
        setError(e);
        return;
      }
    }
    setBusy(true);
    setError("");
    const data = {
      title: title.trim(),
      subtitle: subtitle.trim(),
      slug: finalSlug,
      description: description.trim(),
      rules: rules.map((r) => r.trim()).filter(Boolean),
      access,
      starts_at: startNow || live ? "" : new Date(startLocal).toISOString(),
      duration_minutes: duration,
      problems: problems.map((p) =>
        p.kind === "bank" ? { exercise_slug: p.slug, points: p.points } : { custom: p.custom, points: p.points },
      ),
      prizes: prizes.map((p) => ({ xp: p.xp, note: p.note.trim() })),
    };
    try {
      if (editing) {
        await updateCompetition(initial.slug, data);
        navigate("/kompetisi/" + initial.slug, { state: { flash: "Perubahan kompetisi tersimpan." } });
        return;
      }
      setCreated(await createCompetition(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (created) return <CreatedScreen comp={created} />;

  return (
    <div className="comp-page cc-page">
      <Navbar active="kompetisi" />
      <main className="comp-main cc-main">
        <Link to={editing ? "/kompetisi/" + initial.slug : "/kompetisi"} className="cc-back">
          ← {editing ? "Kembali ke Ruang Kompetisi" : "Kembali ke Arena"}
        </Link>
        <header className="cc-head">
          <span className="comp-badge">
            <i /> {editing ? "Edit Kompetisi" : "Buat Kompetisi"}
          </span>
          <h1>{editing ? initial.title : "Rancang Kompetisimu"}</h1>
        </header>

        {live && (
          <p className="cc-note" role="note">
            Kompetisi sedang berlangsung: hanya detail dan perpanjangan waktu yang bisa diubah. Soal, poin, jadwal mulai,
            dan hadiah dikunci supaya skor peserta tetap adil.
          </p>
        )}

        <ol className="cc-steps" aria-label="Langkah pembuatan">
          {steps.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                className={"cc-step" + (i === step ? " is-active" : "") + (i < step ? " is-done" : "")}
                aria-current={i === step ? "step" : undefined}
                onClick={() => goTo(i)}
              >
                <b>{i < step ? "✓" : i + 1}</b> {s}
              </button>
            </li>
          ))}
        </ol>

        <section className="cc-panel" aria-label={steps[step]}>
          {step === 0 && (
            <DetailStep
              {...{ title, setTitle, slug: finalSlug, setSlug, slugLocked: editing, subtitle, setSubtitle, description, setDescription, rules, setRules, access, setAccess }}
            />
          )}
          {step === 1 && (
            <ScheduleStep
              {...{ startNow, setStartNow, startLocal, setStartLocal, duration, setDuration }}
              locked={live ? { startsAt: initial.starts_at, minDuration } : null}
              editing={editing}
            />
          )}
          {step === 2 && (
            <ProblemStep
              problems={problems}
              setProblems={(v) => {
                setError("");
                setProblems(v);
              }}
            />
          )}
          {step === 3 && (
            <PrizeStep
              prizes={prizes}
              setPrizes={setPrizes}
              summary={{ title, access, startNow, startLocal, duration, problems, editing }}
            />
          )}
        </section>

        {error && (
          <p className="cc-error" role="alert">
            {error}
          </p>
        )}

        <div className="cc-nav">
          {step > 0 && (
            <button type="button" className="cc-btn" onClick={() => goTo(step - 1)} disabled={busy}>
              Kembali
            </button>
          )}
          {step < steps.length - 1 ? (
            <button type="button" className="cc-btn is-primary" onClick={goNext}>
              Lanjut: {steps[step + 1]}
            </button>
          ) : (
            <button type="button" className="cc-btn is-primary" onClick={submit} disabled={busy}>
              {busy
                ? problems.some((p) => p.kind === "custom")
                  ? `${editing ? "Menyimpan" : "Membuat"}… (menjalankan solusi referensi)`
                  : editing
                    ? "Menyimpan…"
                    : "Membuat…"
                : editing
                  ? "Simpan Perubahan"
                  : "Buat Kompetisi"}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

function prizeError(prizes) {
  if (prizes.length > LIMIT.prizes) return `Hadiah maksimal untuk ${LIMIT.prizes} peringkat.`;
  for (let i = 0; i < prizes.length; i++) {
    const xp = prizes[i].xp;
    if (!Number.isInteger(xp) || xp <= 0 || xp > LIMIT.maxXP) return `XP juara ${i + 1} harus 1-${LIMIT.maxXP}.`;
    if (i > 0 && xp >= prizes[i - 1].xp)
      return `Hadiah harus terus berkurang: juara ${i + 1} (${xp} XP) harus lebih kecil dari juara ${i} (${prizes[i - 1].xp} XP).`;
  }
  return "";
}

/* ---------- Langkah 1: Detail ---------- */
function DetailStep({ title, setTitle, slug, setSlug, slugLocked, subtitle, setSubtitle, description, setDescription, rules, setRules, access, setAccess }) {
  const setRule = (i, v) => setRules(rules.map((r, j) => (j === i ? v : r)));
  return (
    <div className="cc-form">
      <Field label="Judul Kompetisi *" htmlFor="cc-title" count={`${title.length}/120`}>
        <input id="cc-title" className="cc-input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="mis. Python Sprint Kelas A" />
      </Field>

      <Field label="Alamat URL" htmlFor="cc-slug" hint={slugLocked ? "Alamat URL tidak bisa diubah supaya link & kode undangan tetap berlaku." : "Dibuat otomatis dari judul; boleh diubah."}>
        <div className="cc-url">
          <span>pyventure/kompetisi/</span>
          <input
            id="cc-slug"
            className="cc-input"
            value={slug}
            readOnly={slugLocked}
            disabled={slugLocked}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
          />
        </div>
      </Field>

      <Field label="Subjudul" htmlFor="cc-sub" count={`${subtitle.length}/200`}>
        <input id="cc-sub" className="cc-input" value={subtitle} maxLength={200} onChange={(e) => setSubtitle(e.target.value)} placeholder="Satu kalimat tentang apa yang dikerjakan peserta" />
      </Field>

      <Field label="Deskripsi" htmlFor="cc-desc" count={`${description.length}/4000`}>
        <textarea id="cc-desc" className="cc-input" rows={4} value={description} maxLength={4000} onChange={(e) => setDescription(e.target.value)} placeholder="Jelaskan tujuan, sasaran peserta, dan hal penting lainnya." />
      </Field>

      <fieldset className="cc-fieldset">
        <legend>Aturan Kompetisi</legend>
        <ol className="cc-rules">
          {rules.map((r, i) => (
            <li key={i}>
              <input className="cc-input" value={r} maxLength={300} aria-label={`Aturan ${i + 1}`} onChange={(e) => setRule(i, e.target.value)} />
              <button type="button" className="cc-icon" aria-label={`Hapus aturan ${i + 1}`} onClick={() => setRules(rules.filter((_, j) => j !== i))}>
                ×
              </button>
            </li>
          ))}
        </ol>
        {rules.length < LIMIT.rules && (
          <button type="button" className="cc-link" onClick={() => setRules([...rules, ""])}>
            + Tambah aturan
          </button>
        )}
        <p className="cc-hint">Ketentuan penilaian (benar = poin penuh, salah = 0, papan dibekukan di akhir) ditambahkan otomatis.</p>
      </fieldset>

      <fieldset className="cc-fieldset">
        <legend>Akses</legend>
        <div className="cc-options">
          <Option checked={access === "public"} onChange={() => setAccess("public")} name="access" title="Publik">
            Tampil di Arena. Siapa pun bisa ikut, atau lewat kode undangan.
          </Option>
          <Option checked={access === "private"} onChange={() => setAccess("private")} name="access" title="Private">
            Tersembunyi dari Arena. Hanya bisa diikuti lewat kode/link undangan.
          </Option>
        </div>
      </fieldset>
    </div>
  );
}

/* ---------- Langkah 2: Jadwal ---------- */
function ScheduleStep({ startNow, setStartNow, startLocal, setStartLocal, duration, setDuration, locked, editing }) {
  const isPreset = DURATIONS.some((d) => d.min === duration);
  const freeze = freezeFor(duration);
  const durations = locked ? DURATIONS.filter((d) => d.min >= locked.minDuration) : DURATIONS;
  return (
    <div className="cc-form">
      {locked ? (
        <fieldset className="cc-fieldset">
          <legend>Waktu Pembukaan</legend>
          <p className="cc-hint">
            Dimulai <b>{formatDateTime(locked.startsAt)}</b> (terkunci karena kompetisi sudah berjalan).
          </p>
        </fieldset>
      ) : (
      <fieldset className="cc-fieldset">
        <legend>Waktu Pembukaan</legend>
        <div className="cc-options">
          <Option checked={startNow} onChange={() => setStartNow(true)} name="start" title="Mulai sekarang">
            Kompetisi langsung dibuka setelah {editing ? "disimpan" : "dibuat"}.
          </Option>
          <Option checked={!startNow} onChange={() => setStartNow(false)} name="start" title="Jadwalkan">
            Soal baru terlihat saat waktu pembukaan tiba.
          </Option>
        </div>
        {!startNow && (
          <Field label="Tanggal & jam pembukaan" htmlFor="cc-start">
            <input id="cc-start" type="datetime-local" className="cc-input cc-narrow" value={startLocal} onChange={(e) => setStartLocal(e.target.value)} />
          </Field>
        )}
      </fieldset>
      )}

      <fieldset className="cc-fieldset">
        <legend>Durasi</legend>
        <div className="cc-chips">
          {durations.map((d) => (
            <button key={d.min} type="button" className={"cc-chip" + (duration === d.min ? " is-on" : "")} aria-pressed={duration === d.min} onClick={() => setDuration(d.min)}>
              {d.label}
            </button>
          ))}
          <label className={"cc-chip cc-custom-dur" + (!isPreset ? " is-on" : "")}>
            Custom
            <input
              type="number"
              min={locked ? locked.minDuration : 15}
              max={43200}
              value={duration}
              aria-label="Durasi custom dalam menit"
              onChange={(e) => setDuration(Math.round(Number(e.target.value)) || 0)}
            />
            menit
          </label>
        </div>
        <p className="cc-hint">
          Durasi: <b>{humanDuration(duration)}</b>.
          {locked && <> Hanya boleh diperpanjang (minimal {humanDuration(locked.minDuration)}).</>}
          {freeze > 0 && (
            <>
              {" "}
              ❄ Papan peringkat dibekukan <b>{freeze} menit terakhir</b>; hasil asli diumumkan setelah kompetisi selesai.
            </>
          )}
        </p>
      </fieldset>
    </div>
  );
}

/* ---------- Langkah 3: Soal ---------- */
function ProblemStep({ problems, setProblems }) {
  const [tab, setTab] = useState("bank");
  const [editing, setEditing] = useState(null); // soal custom yang sedang diedit ulang
  const full = problems.length >= LIMIT.problems;

  const add = (item) => setProblems((ps) => (ps.length >= LIMIT.problems ? ps : [...ps, { key: nextKey(), ...item }]));
  const update = (key, patch) => setProblems((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const remove = (key) => setProblems((ps) => ps.filter((p) => p.key !== key));
  const move = (i, d) =>
    setProblems((ps) => {
      const next = [...ps];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  const edit = (p) => {
    remove(p.key);
    setEditing({ key: nextKey(), custom: p.custom, points: p.points });
    setTab("custom");
  };

  return (
    <div className="cc-problems">
      <div className="cc-picked">
        <h2 className="cc-subtitle">
          Soal Terpilih <small>({problems.length}/{LIMIT.problems})</small>
        </h2>
        {problems.length === 0 ? (
          <p className="cc-hint">Belum ada soal. Pilih dari bank soal atau tulis soal sendiri.</p>
        ) : (
          <ol className="cc-picked-list">
            {problems.map((p, i) => (
              <li key={p.key}>
                <span className="cc-picked-no">S{i + 1}</span>
                <span className="cc-picked-title">
                  <b>{p.kind === "bank" ? p.title : p.custom.title}</b>
                  <small>
                    {p.kind === "bank" ? p.source : "Soal buatanmu"} • {(p.kind === "bank" ? p.mode : p.custom.mode) === "function" ? "fungsi" : "output"}
                  </small>
                </span>
                <label className="cc-points">
                  <input
                    type="number"
                    min={LIMIT.minPoints}
                    max={LIMIT.maxPoints}
                    step={50}
                    value={p.points}
                    aria-label={`Poin soal ${i + 1}`}
                    onChange={(e) => update(p.key, { points: Math.round(Number(e.target.value)) || 0 })}
                  />
                  pts
                </label>
                <span className="cc-row-tools">
                  <button type="button" className="cc-icon" disabled={i === 0} aria-label={`Naikkan soal ${i + 1}`} onClick={() => move(i, -1)}>
                    ↑
                  </button>
                  <button type="button" className="cc-icon" disabled={i === problems.length - 1} aria-label={`Turunkan soal ${i + 1}`} onClick={() => move(i, 1)}>
                    ↓
                  </button>
                  {p.kind === "custom" && (
                    <button type="button" className="cc-icon" aria-label={`Edit soal ${i + 1}`} onClick={() => edit(p)}>
                      ✎
                    </button>
                  )}
                  <button type="button" className="cc-icon" aria-label={`Hapus soal ${i + 1}`} onClick={() => remove(p.key)}>
                    ×
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="cc-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "bank"} className={"cc-tab" + (tab === "bank" ? " is-on" : "")} onClick={() => setTab("bank")}>
          Bank Soal
        </button>
        <button type="button" role="tab" aria-selected={tab === "custom"} className={"cc-tab" + (tab === "custom" ? " is-on" : "")} onClick={() => setTab("custom")}>
          Tulis Soal Baru
        </button>
      </div>

      {full && <p className="cc-hint">Sudah {LIMIT.problems} soal (maksimal).</p>}
      {tab === "bank" ? (
        <BankPicker picked={problems} disabled={full} onPick={(b) => add({ kind: "bank", slug: b.slug, title: b.title, source: b.source, mode: b.mode, points: 500 })} />
      ) : (
        <CustomProblemForm
          key={editing ? "edit-" + editing.key : "new"}
          initial={editing}
          disabled={full}
          onAdd={(custom, points) => {
            add({ kind: "custom", custom, points });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function BankPicker({ picked, onPick, disabled }) {
  const { data: bank, error, reload } = useApi(getProblemBank, []);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("Semua");

  const sources = useMemo(() => ["Semua", ...new Set((bank ?? []).map((b) => b.source))], [bank]);
  const used = new Set(picked.filter((p) => p.kind === "bank").map((p) => p.slug));
  const q = query.trim().toLowerCase();
  const list = (bank ?? []).filter(
    (b) => (source === "Semua" || b.source === source) && (!q || b.title.toLowerCase().includes(q) || b.slug.includes(q)),
  );

  if (!bank) return <PageState error={error} onRetry={reload} />;
  return (
    <div className="cc-bank">
      <div className="cc-bank-filters">
        <input className="cc-input" type="search" placeholder="Cari judul soal…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari soal" />
        <select className="cc-input cc-select" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Filter sumber soal">
          {sources.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {list.length === 0 ? (
        <p className="cc-hint">Tidak ada soal yang cocok.</p>
      ) : (
        <ul className="cc-bank-list">
          {list.map((b) => (
            <li key={b.slug}>
              <span className="cc-bank-title">
                <b>{b.title}</b>
                <small>
                  {b.source} • {DIFF_LABEL[b.difficulty] ?? b.difficulty} • {b.mode === "function" ? "fungsi" : "output"} • {b.test_count} test
                </small>
              </span>
              <button type="button" className="cc-btn is-small" disabled={disabled || used.has(b.slug)} onClick={() => onPick(b)}>
                {used.has(b.slug) ? "Terpilih" : "+ Tambah"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const emptyCustom = {
  title: "",
  description: "",
  input_format: "",
  output_format: "",
  starter_code: "",
  difficulty: "intermediate",
  mode: "function",
  solution: "",
  tests: [
    { input: "", hidden: false },
    { input: "", hidden: true },
  ],
};

function CustomProblemForm({ initial, onAdd, disabled }) {
  const [c, setC] = useState(() => (initial ? { ...emptyCustom, ...initial.custom } : emptyCustom));
  const [points, setPoints] = useState(initial?.points ?? 500);
  const [err, setErr] = useState("");
  const titleRef = useRef(null);
  const set = (patch) => setC((v) => ({ ...v, ...patch }));
  const setTest = (i, patch) => set({ tests: c.tests.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const fn = c.mode === "function";

  const check = () => {
    if (c.title.trim().length < 3) return "Judul soal minimal 3 karakter.";
    if (c.description.trim().length < 10) return "Deskripsi soal minimal 10 karakter.";
    if (!c.solution.trim()) return "Isi solusi referensi: output yang benar dihitung dari solusi ini.";
    if (!c.tests.some((t) => !t.hidden) || !c.tests.some((t) => t.hidden)) return "Butuh minimal 1 test contoh dan 1 test tersembunyi.";
    if (fn && c.tests.some((t) => !t.input.trim())) return "Setiap test mode fungsi harus berisi pemanggilan, mis. luas(3, 4).";
    if (!(points >= LIMIT.minPoints && points <= LIMIT.maxPoints)) return `Poin harus ${LIMIT.minPoints}-${LIMIT.maxPoints}.`;
    return "";
  };

  const submit = () => {
    const e = check();
    setErr(e);
    if (e) return;
    onAdd(
      {
        ...c,
        title: c.title.trim(),
        description: c.description.trim(),
        tests: c.tests.map((t) => ({ input: fn ? t.input.trim() : t.input, hidden: t.hidden })),
      },
      points,
    );
    setC(emptyCustom);
    setPoints(500);
    titleRef.current?.focus();
  };

  return (
    <div className="cc-custom">
      <div className="cc-grid2">
        <Field label="Judul soal *" htmlFor="cu-title">
          <input id="cu-title" ref={titleRef} className="cc-input" value={c.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="mis. Luas Persegi Panjang" />
        </Field>
        <div className="cc-grid2 is-tight">
          <Field label="Tingkat" htmlFor="cu-diff">
            <select id="cu-diff" className="cc-input cc-select" value={c.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
              <option value="beginner">Easy</option>
              <option value="intermediate">Medium</option>
              <option value="advanced">Hard</option>
            </select>
          </Field>
          <Field label="Poin" htmlFor="cu-points">
            <input id="cu-points" type="number" className="cc-input" min={LIMIT.minPoints} max={LIMIT.maxPoints} step={50} value={points} onChange={(e) => setPoints(Math.round(Number(e.target.value)) || 0)} />
          </Field>
        </div>
      </div>

      <fieldset className="cc-fieldset">
        <legend>Cara dinilai</legend>
        <div className="cc-options">
          <Option checked={fn} onChange={() => set({ mode: "function" })} name="cu-mode" title="Fungsi (return)">
            Peserta menulis fungsi; test berisi pemanggilan seperti <code>luas(3, 4)</code> dan dinilai dari nilai return.
          </Option>
          <Option checked={!fn} onChange={() => set({ mode: "output" })} name="cu-mode" title="Program (input → print)">
            Test berisi teks input (stdin); dinilai dari output <code>print()</code>.
          </Option>
        </div>
      </fieldset>

      <Field label="Deskripsi soal *" htmlFor="cu-desc">
        <textarea id="cu-desc" className="cc-input" rows={4} value={c.description} onChange={(e) => set({ description: e.target.value })} placeholder="Ceritakan masalahnya dan apa yang harus dibuat peserta." />
      </Field>
      <div className="cc-grid2">
        <Field label={fn ? "Parameter fungsi" : "Format input"} htmlFor="cu-in">
          <textarea id="cu-in" className="cc-input" rows={2} value={c.input_format} onChange={(e) => set({ input_format: e.target.value })} placeholder={fn ? "p, l: bilangan bulat positif" : "Baris 1: bilangan bulat N"} />
        </Field>
        <Field label={fn ? "Nilai return" : "Format output"} htmlFor="cu-out">
          <textarea id="cu-out" className="cc-input" rows={2} value={c.output_format} onChange={(e) => set({ output_format: e.target.value })} placeholder={fn ? "Luas (int)" : "Satu baris berisi hasil"} />
        </Field>
      </div>

      <div className="cc-grid2">
        <Field label="Kode awal untuk peserta" htmlFor="cu-starter">
          <textarea id="cu-starter" className="cc-input cc-code" rows={5} value={c.starter_code} spellCheck={false} onChange={(e) => set({ starter_code: e.target.value })} placeholder={fn ? "def luas(p, l):\n    # tulis kodemu\n    pass" : "# tulis kodemu"} />
        </Field>
        <Field label="Solusi referensi * (rahasia)" htmlFor="cu-sol" hint="Dijalankan server untuk menghitung output yang benar.">
          <textarea id="cu-sol" className="cc-input cc-code" rows={5} value={c.solution} spellCheck={false} onChange={(e) => set({ solution: e.target.value })} placeholder={fn ? "def luas(p, l):\n    return p * l" : "n = int(input())\nprint(n * 2)"} />
        </Field>
      </div>

      <fieldset className="cc-fieldset">
        <legend>Test case ({c.tests.length}/{LIMIT.testsPerCustom})</legend>
        <ol className="cc-tests">
          {c.tests.map((t, i) => (
            <li key={i}>
              <span className="cc-test-no">#{i + 1}</span>
              {fn ? (
                <input className="cc-input cc-code" value={t.input} aria-label={`Pemanggilan test ${i + 1}`} placeholder="luas(3, 4)" onChange={(e) => setTest(i, { input: e.target.value })} />
              ) : (
                <textarea className="cc-input cc-code" rows={2} value={t.input} aria-label={`Input test ${i + 1}`} placeholder={"5\n3"} onChange={(e) => setTest(i, { input: e.target.value })} />
              )}
              <label className="cc-check">
                <input type="checkbox" checked={t.hidden} onChange={(e) => setTest(i, { hidden: e.target.checked })} /> Tersembunyi
              </label>
              <button type="button" className="cc-icon" disabled={c.tests.length <= 2} aria-label={`Hapus test ${i + 1}`} onClick={() => set({ tests: c.tests.filter((_, j) => j !== i) })}>
                ×
              </button>
            </li>
          ))}
        </ol>
        {c.tests.length < LIMIT.testsPerCustom && (
          <button type="button" className="cc-link" onClick={() => set({ tests: [...c.tests, { input: "", hidden: true }] })}>
            + Tambah test
          </button>
        )}
        <p className="cc-hint">Test contoh terlihat oleh peserta; test tersembunyi hanya dipakai saat menilai. Output yang benar dihitung otomatis dari solusi referensi saat kompetisi dibuat.</p>
      </fieldset>

      {err && (
        <p className="cc-error" role="alert">
          {err}
        </p>
      )}
      <button type="button" className="cc-btn is-primary" disabled={disabled} onClick={submit}>
        + Tambahkan ke Daftar Soal
      </button>
    </div>
  );
}

/* ---------- Langkah 4: Hadiah & tinjau ---------- */
function PrizeStep({ prizes, setPrizes, summary }) {
  const err = prizeError(prizes);
  const setPrize = (i, patch) => setPrizes(prizes.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const total = summary.problems.reduce((s, p) => s + (p.points || 0), 0);
  const addPrize = () => {
    const last = prizes.at(-1)?.xp ?? 600;
    setPrizes([...prizes, { xp: Math.max(1, Math.floor(last / 2)), note: "" }]);
  };

  return (
    <div className="cc-form">
      <fieldset className="cc-fieldset">
        <legend>Hadiah per Peringkat</legend>
        <p className="cc-hint">XP hadiah otomatis masuk ke XP pemenang setelah kompetisi selesai. Hadiah wajib terus berkurang dari Juara 1 ke bawah; peserta dengan 0 poin tidak mendapat hadiah.</p>
        <ol className="cc-prizes">
          {prizes.map((p, i) => {
            const bad = !Number.isInteger(p.xp) || p.xp <= 0 || (i > 0 && p.xp >= prizes[i - 1].xp);
            return (
              <li key={i} className={bad ? "is-bad" : ""}>
                <span className={"cc-medal rank-" + Math.min(i + 1, 4)}>{i + 1}</span>
                <label className="cc-points">
                  <input type="number" min={1} max={LIMIT.maxXP} value={p.xp} aria-label={`XP juara ${i + 1}`} onChange={(e) => setPrize(i, { xp: Math.round(Number(e.target.value)) || 0 })} />
                  XP
                </label>
                <input className="cc-input" value={p.note} maxLength={120} placeholder="Catatan (opsional), mis. Sertifikat" aria-label={`Catatan hadiah juara ${i + 1}`} onChange={(e) => setPrize(i, { note: e.target.value })} />
                <button type="button" className="cc-icon" aria-label={`Hapus hadiah juara ${i + 1}`} onClick={() => setPrizes(prizes.filter((_, j) => j !== i))}>
                  ×
                </button>
              </li>
            );
          })}
        </ol>
        {prizes.length < LIMIT.prizes && (
          <button type="button" className="cc-link" onClick={addPrize}>
            + Tambah peringkat
          </button>
        )}
        {err && <p className="cc-warn">{err}</p>}
      </fieldset>

      <fieldset className="cc-fieldset">
        <legend>Ringkasan</legend>
        <dl className="cc-summary">
          <dt>Judul</dt>
          <dd>{summary.title || "—"}</dd>
          <dt>Akses</dt>
          <dd>{summary.access === "private" ? "Private (lewat kode undangan)" : "Publik (+ kode undangan)"}</dd>
          <dt>Dibuka</dt>
          <dd>
            {summary.startNow ? `Segera setelah ${summary.editing ? "disimpan" : "dibuat"}` : formatDateTime(summary.startLocal)}
          </dd>
          <dt>Durasi</dt>
          <dd>
            {humanDuration(summary.duration)} (freeze {freezeFor(summary.duration)} menit terakhir)
          </dd>
          <dt>Soal</dt>
          <dd>
            {summary.problems.length} soal • maks {total.toLocaleString("id-ID")} pts
          </dd>
        </dl>
      </fieldset>
    </div>
  );
}

/* ---------- Setelah dibuat: kode undangan ---------- */
function CreatedScreen({ comp }) {
  const link = `${window.location.origin}/kompetisi/gabung/${comp.invite_code}`;
  return (
    <div className="comp-page cc-page">
      <Navbar active="kompetisi" />
      <main className="comp-main cc-main">
        <section className="cc-panel cc-done">
          <span className="comp-badge">
            <i /> Kompetisi Dibuat
          </span>
          <h1>{comp.title}</h1>
          <p className="cc-hint">
            {comp.state === "upcoming" ? `Dibuka ${formatDateTime(comp.starts_at)}` : "Sudah dibuka"} • berakhir {formatDateTime(comp.ends_at)} •{" "}
            {comp.access === "private" ? "Private" : "Publik"}
          </p>

          <div className="cc-invite">
            <span className="comp-stat-label">Kode Undangan</span>
            <strong className="cc-code-big">{comp.invite_code}</strong>
            <CopyButton text={comp.invite_code} label="Salin kode" />
          </div>
          <div className="cc-invite">
            <span className="comp-stat-label">Link Undangan</span>
            <code className="cc-link-box">{link}</code>
            <CopyButton text={link} label="Salin link" />
          </div>
          <p className="cc-hint">
            {comp.access === "private"
              ? "Kompetisi private tidak tampil di Arena; bagikan kode atau link ini ke peserta."
              : "Kompetisi publik tampil di Arena; kode/link ini memudahkan peserta langsung bergabung."}{" "}
            Kode ini juga bisa dilihat lagi di ruang kompetisi.
          </p>

          <div className="cc-nav">
            <Link to="/kompetisi" className="cc-btn">
              Ke Arena
            </Link>
            <Link to={"/kompetisi/" + comp.slug} className="cc-btn is-primary">
              Buka Ruang Kompetisi
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

/* ---------- Komponen kecil ---------- */
function Field({ label, htmlFor, hint, count, children }) {
  return (
    <div className="cc-field">
      <span className="cc-label-row">
        <label htmlFor={htmlFor}>{label}</label>
        {count && <small>{count}</small>}
      </span>
      {children}
      {hint && <small className="cc-hint">{hint}</small>}
    </div>
  );
}

function Option({ checked, onChange, name, title, children }) {
  return (
    <label className={"cc-option" + (checked ? " is-on" : "")}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <strong>{title}</strong>
      <span>{children}</span>
    </label>
  );
}

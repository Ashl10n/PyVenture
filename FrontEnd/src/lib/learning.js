/* Label & hitungan kecil untuk modul dan tantangan (dipakai beberapa halaman). */

export const DIFFICULTY = {
  beginner: "Easy Challenge",
  intermediate: "Medium Challenge",
  advanced: "Hard Challenge",
};

/* Progres modul = kuis (jika ada) + tantangan yang selesai. */
export function stageProgress(st) {
  const total = st.exercises_total + (st.quiz_required ? 1 : 0);
  const done = st.exercises_solved + (st.quiz_passed ? 1 : 0);
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

/* Bandingkan output program dengan output contoh, sama seperti penilai server
   (internal/learning/grader.go normalize): akhir baris \r\n = \n, spasi di ujung
   tiap baris dan baris kosong di akhir diabaikan. */
export const normalizeOutput = (s) =>
  String(s ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n+$/, "");

export const sameOutput = (actual, expected) => normalizeOutput(actual) === normalizeOutput(expected);

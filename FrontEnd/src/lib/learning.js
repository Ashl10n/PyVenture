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

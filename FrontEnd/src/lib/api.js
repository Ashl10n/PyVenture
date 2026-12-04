// src/lib/api.js — jembatan React <-> backend Go. Semua data & penilaian ada di server.

// Garis miring di akhir dibuang supaya `${API_URL}${path}` tidak menjadi "//api/...".
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/+$/, "");
const SESSION_KEY = "pyventure_session";

/* ---------- Sesi (token JWT) ---------- */
// remember = true  -> localStorage   (tetap login setelah browser ditutup)
// remember = false -> sessionStorage (hilang saat tab ditutup)
function saveSession(data, remember) {
  clearSession();
  const store = remember ? localStorage : sessionStorage;
  store.setItem(SESSION_KEY, JSON.stringify({ token: data.token, user: data.user }));
}

// Waktu kedaluwarsa token (detik, klaim `exp`). Payload JWT = base64url JSON.
function tokenExp(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return Number(JSON.parse(atob(part)).exp) || 0;
  } catch {
    return 0;
  }
}

// Token kedaluwarsa dianggap tidak login: sesi langsung dihapus, supaya halaman
// tidak sempat memuat dashboard lalu terlempar ke /login karena 401.
export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
  let session = null;
  try {
    session = raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
  if (session?.token && tokenExp(session.token) * 1000 <= Date.now()) {
    clearSession();
    return null;
  }
  return session;
}

// Kunci sessionStorage milik user yang sedang login (mis. draft kode), supaya
// user lain yang login di tab yang sama tidak melihat kode orang sebelumnya.
export const userKey = (name) => `${name}:${getSession()?.user?.id ?? "anon"}`;

// Path tujuan setelah login (?next=... / state.from). Hanya path internal, bukan
// "//evil.com" atau URL lengkap, supaya tidak bisa dipakai sebagai open redirect.
export const safeNext = (path) =>
  typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : null;

// Hanya untuk menyembunyikan menu admin; server tetap menolak non-admin (403).
export const isAdmin = () => Boolean(getSession()?.user?.is_admin);

// Setelah username diganti di pengaturan, sesi yang tersimpan ikut diperbarui.
export function updateSessionUser(patch) {
  for (const store of [localStorage, sessionStorage]) {
    const raw = store.getItem(SESSION_KEY);
    if (!raw) continue;
    try {
      const s = JSON.parse(raw);
      store.setItem(SESSION_KEY, JSON.stringify({ ...s, user: { ...s.user, ...patch } }));
    } catch {
      /* sesi rusak: biarkan, getSession akan mengabaikannya */
    }
  }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

/* ---------- Request ---------- */
// Melempar Error dengan pesan dari backend; err.status = kode HTTP.
// 401 (token kedaluwarsa/tidak valid) -> sesi dihapus dan user diarahkan ke /login.
// body berupa Blob (mis. gambar avatar) dikirim apa adanya, selain itu sebagai JSON.
async function request(path, { method = "GET", body, auth = true } = {}) {
  const raw = body instanceof Blob;
  const headers = { "Content-Type": raw ? body.type || "application/octet-stream" : "application/json" };
  if (auth) headers.Authorization = `Bearer ${getSession()?.token ?? ""}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error("Tidak bisa terhubung ke server. Cek koneksi internetmu, lalu coba lagi.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (auth && res.status === 401) {
      clearSession();
      const here = window.location.pathname + window.location.search;
      window.location.assign(here === "/login" ? "/login" : "/login?next=" + encodeURIComponent(here));
    }
    const fallback =
      res.status === 429
        ? "Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi."
        : res.status >= 500
          ? "Server sedang bermasalah. Coba lagi sebentar lagi."
          : res.status === 413
            ? "File terlalu besar."
            : "Terjadi kesalahan pada server.";
    const err = new Error(data.error || fallback);
    err.status = res.status;
    throw err;
  }
  return data;
}

const get = (path) => request(path);
const put = (path, body) => request(path, { method: "PUT", body });
const del = (path) => request(path, { method: "DELETE" });
const post = (path, body) => request(path, { method: "POST", body: body ?? {} });

/* ---------- Auth ---------- */
// Register TIDAK langsung login: backend mengirim kode 6 digit ke email,
// lalu user memasukkannya di halaman /verify.
export const register = ({ username, email, password }) =>
  request("/api/auth/register", { method: "POST", body: { username, email, password }, auth: false });

export const resendCode = (email) =>
  request("/api/auth/resend", { method: "POST", body: { email }, auth: false });

export async function verifyEmail({ email, code }, remember = true) {
  const data = await request("/api/auth/verify", { method: "POST", body: { email, code }, auth: false });
  saveSession(data, remember);
  return data;
}

// Lupa sandi: minta kode ke email, lalu kode + sandi baru -> langsung login.
export const requestPasswordReset = (email) =>
  request("/api/auth/forgot", { method: "POST", body: { email }, auth: false });

export async function resetPassword({ email, code, password }, remember = true) {
  const data = await request("/api/auth/reset", { method: "POST", body: { email, code, password }, auth: false });
  saveSession(data, remember);
  return data;
}

// 403 = sandi benar tetapi email belum diverifikasi.
export async function login({ email, password }, remember = true) {
  const data = await request("/api/auth/login", { method: "POST", body: { email, password }, auth: false });
  saveSession(data, remember);
  return data;
}

/* ---------- Modul, materi, progres ---------- */
export const getMap = () => get("/api/map");
export const getProgress = () => get("/api/me/progress");
export const getLeaderboard = () => get("/api/leaderboard");

export const getStage = (slug) => get(`/api/stages/${slug}`);
export const getStageModule = (slug) => get(`/api/stages/${slug}/module`);
export const saveNote = (sectionId, note) =>
  request(`/api/sections/${sectionId}/note`, { method: "PUT", body: { note } });
export const completeSection = (sectionId) => post(`/api/sections/${sectionId}/complete`);

/* ---------- Kuis ---------- */
export const getQuizStatus = (slug) => get(`/api/stages/${slug}/quiz`);
export const startQuiz = (slug) => post(`/api/stages/${slug}/quiz/attempts`);
// answers = { [questionId]: optionId }
export const submitQuiz = (attemptId, answers) => post(`/api/quiz/attempts/${attemptId}/submit`, { answers });

/* ---------- Tantangan ---------- */
export const getExercise = (slug) => get(`/api/exercises/${slug}`);
export const getExerciseContext = (slug) => get(`/api/exercises/${slug}/context`);
export const runCode = (slug, code) => post(`/api/exercises/${slug}/run`, { code });
export const submitCode = (slug, code) => post(`/api/exercises/${slug}/submit`, { code });
export const getSolution = (slug) => get(`/api/exercises/${slug}/solution`);
export const nextHint = (slug) => post(`/api/exercises/${slug}/hints/next`);

/* ---------- Kompetisi ---------- */
export const getCompetitions = () => get("/api/competitions");
export const createCompetition = (data) => post("/api/competitions", data);
export const getCompetition = (slug) => get(`/api/competitions/${slug}`);
// Kelola (hanya admin pembuat): data form edit, simpan perubahan, hapus/batalkan.
export const getCompetitionEdit = (slug) => get(`/api/competitions/${slug}/edit`);
export const updateCompetition = (slug, data) => put(`/api/competitions/${slug}`, data);
// -> { deleted: true } bila dihapus permanen, { cancelled: true } bila dibatalkan (sudah ada submission)
export const deleteCompetition = (slug) => del(`/api/competitions/${slug}`);
export const joinCompetition = (slug) => post(`/api/competitions/${slug}/join`);
export const joinByCode = (code) => post("/api/competitions/join-code", { code });
export const getProblemBank = () => get("/api/competitions/bank");
export const getCompetitionLeaderboard = (slug) => get(`/api/competitions/${slug}/leaderboard`);
export const runProblem = (slug, label, code, stdin) =>
  post(`/api/competitions/${slug}/problems/${label}/run`, stdin === undefined ? { code } : { code, stdin });
export const submitProblem = (slug, label, code) =>
  post(`/api/competitions/${slug}/problems/${label}/submit`, { code });

/* ---------- Profil & teman ---------- */
// URL gambar avatar/banner dari backend ("/api/media/...") -> URL lengkap.
export const mediaUrl = (path) => (path ? API_URL + path : null);

export const getMyProfile = () => get("/api/me/profile");
// data: { username?, display_name?, bio?, location?, banner_preset?, accent? }
export const updateProfile = (data) => put("/api/me/profile", data);
export const changePassword = (current_password, new_password) =>
  put("/api/me/password", { current_password, new_password });
// kind = "avatar" | "banner"; blob = gambar yang sudah dikecilkan (lib/image.js)
export const uploadMedia = (kind, blob) => put(`/api/me/media/${kind}`, blob);
export const deleteMedia = (kind) => del(`/api/me/media/${kind}`);

export const getUser = (username) => get(`/api/users/${encodeURIComponent(username)}`);
export const searchUsers = (q) => get(`/api/users?q=${encodeURIComponent(q)}`);

export const getFriends = () => get("/api/friends");
const friendPath = (username) => `/api/friends/${encodeURIComponent(username)}`;
export const addFriend = (username) => post(friendPath(username));
export const acceptFriend = (username) => post(friendPath(username) + "/accept");
export const removeFriend = (username) => del(friendPath(username));

import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import Landing from "./Landing.jsx";
import AuthPage from "./pages/authpage.jsx";
import Navbar from "./components/Navbar.jsx";
import PageState from "./components/PageState.jsx";
import { getProgress, getSession, getStage, isAdmin } from "./lib/api.js";
import { useApi } from "./lib/useApi.js";

// Halaman pertama (landing & login) ikut bundle utama; sisanya dimuat saat dibuka
// supaya kunjungan pertama lebih ringan.
const VerifyPage = lazy(() => import("./pages/verifypage.jsx"));
const ForgotPage = lazy(() => import("./pages/forgotpage.jsx"));
const NotFoundPage = lazy(() => import("./pages/notfoundpage.jsx"));
const DashboardPage = lazy(() => import("./pages/dashboardpage.jsx"));
const LearningPage = lazy(() => import("./pages/learningpage.jsx"));
const ModulePage = lazy(() => import("./pages/modulepage.jsx"));
const QuizPage = lazy(() => import("./pages/quizpage.jsx"));
const CodePage = lazy(() => import("./pages/codepage.jsx"));
const ResultPage = lazy(() => import("./pages/resultpage.jsx"));
const PembahasanPage = lazy(() => import("./pages/pembahasanpage.jsx"));
const CompetitionPage = lazy(() => import("./pages/competitionpage.jsx"));
const CompetitionWorkspace = lazy(() => import("./pages/competitionworkspace.jsx"));
const CompetitionCreatePage = lazy(() => import("./pages/competitioncreate.jsx"));
const CompetitionJoinPage = lazy(() => import("./pages/competitionjoin.jsx"));
const CompetitionEditPage = lazy(() => import("./pages/competitionedit.jsx"));
const ProfilePage = lazy(() => import("./pages/profilepage.jsx"));
const FriendsPage = lazy(() => import("./pages/friendspage.jsx"));
const SettingsPage = lazy(() => import("./pages/settingspage.jsx"));

/* Semua halaman di dalamnya butuh login; tanpa sesi -> /login (lalu kembali ke sini). */
function RequireAuth() {
  const location = useLocation();
  if (!getSession()?.token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/* Halaman tamu (landing, login, daftar): yang sudah login langsung ke dashboard. */
function GuestOnly({ children }) {
  return getSession()?.token ? <Navigate to="/dashboard" replace /> : children;
}

/* /quest -> langsung ke langkah berikutnya: kuis modul yang belum lulus,
   atau tantangan pertama yang belum selesai. */
async function nextStep() {
  const { current_stage: slug } = await getProgress();
  if (!slug) return "/modul";
  const stage = await getStage(slug);
  if (stage.quiz_required && !stage.quiz_passed) return `/modul/${slug}/kuis`;
  const current = stage.exercises.find((e) => e.state === "current");
  return current ? "/quest/" + current.slug : "/modul/" + slug;
}

/* Tujuan redirect bisa halaman kuis/modul; state.navTab membuat Navbar tetap menyorot
   "Quest & Latihan" karena user datang dari tab itu. */
function QuestIndex() {
  const { data: path, error } = useApi(nextStep, []);
  if (path) return <Navigate to={path} replace state={{ navTab: "quest" }} />;
  return (
    <>
      <Navbar active="quest" />
      <PageState error={error} backTo="/modul" backLabel="Ke Daftar Modul" />
    </>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageState />}>
      <Routes>
        {/* Sudah login -> langsung ke dashboard, tidak perlu lewat landing lagi. */}
        <Route path="/" element={<GuestOnly><Landing /></GuestOnly>} />
        <Route path="/login" element={<GuestOnly><AuthPage key="login" mode="login" /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><AuthPage key="register" mode="register" /></GuestOnly>} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/lupa-sandi" element={<ForgotPage />} />

        <Route element={<RequireAuth />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/modul" element={<LearningPage />} />
          <Route path="/modul/:slug" element={<ModulePage />} />
          <Route path="/modul/:slug/kuis" element={<QuizPage />} />
          <Route path="/kompetisi" element={<CompetitionPage />} />
          <Route
            path="/kompetisi/baru"
            element={isAdmin() ? <CompetitionCreatePage /> : <Navigate to="/kompetisi" replace />}
          />
          <Route path="/kompetisi/gabung/:code" element={<CompetitionJoinPage />} />
          <Route
            path="/kompetisi/:slug/edit"
            element={isAdmin() ? <CompetitionEditPage /> : <Navigate to="/kompetisi" replace />}
          />
          <Route path="/kompetisi/:slug" element={<CompetitionWorkspace />} />
          <Route path="/u/:username" element={<ProfilePage />} />
          <Route path="/teman" element={<FriendsPage />} />
          <Route path="/pengaturan" element={<SettingsPage />} />
          <Route path="/quest" element={<QuestIndex />} />
          <Route path="/quest/:slug" element={<CodePage />} />
          <Route path="/quest/:slug/hasil" element={<ResultPage />} />
          <Route path="/quest/:slug/pembahasan" element={<PembahasanPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

import React, { lazy, Suspense } from "react";
import { Routes, Route, useLocation, Navigate, Link } from "react-router-dom";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ToastProvider } from "./contexts/ToastContext";
import ErrorBoundary from "./components/ErrorBoundary";
import HomePage from "./components/HomePage";
import Header from "./components/Header";
import AdminRoute from "./components/AdminRoute";

// Lazy-loaded route views for optimized code splitting
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const Topics = lazy(() => import("./pages/Topics"));
const TopicPage = lazy(() => import("./pages/TopicPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const LeaderboardPage = lazy(() => import("./pages/LeaderboardPage"));
const POTDPage = lazy(() => import("./pages/POTDPage"));
const SolutionPage = lazy(() => import("./pages/SolutionPage"));
const VisualizersPage = lazy(() => import("./pages/VisualizersPage"));
const VisualizerDetailPage = lazy(() => import("./pages/VisualizerDetailPage"));
const SupportCreatorPage = lazy(() => import("./pages/SupportCreatorPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));

const PageLoader: React.FC = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/20 border-t-emerald-500" />
      <span className="text-xs font-medium text-[var(--text-muted)]">Loading...</span>
    </div>
  </div>
);

function App() {
  const location = useLocation();
  const isAdminConsole = location.pathname.startsWith('/admin');

  return (
    <ThemeProvider>
      <ToastProvider>
        <div
          className="min-h-screen font-sans"
        style={{
          backgroundColor: 'var(--bg-base)',
          color: 'var(--text-primary)',
        }}
      >
        {!isAdminConsole && <Header />}
        <ErrorBoundary>
          <div key={location.pathname} className="page-transition">
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Main Landing Page */}
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
                <Route path="/topics" element={<Topics />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/profile/:username" element={<ProfilePage />} />
                <Route path="/leaderboard" element={<LeaderboardPage />} />
                <Route path="/topic/:slug" element={<TopicPage />} />
                <Route path="/problem/:id/solution" element={<SolutionPage />} />
                <Route path="/potd" element={<POTDPage />} />
                <Route path="/visualizers" element={<VisualizersPage />} />
                <Route path="/visualizers/:slug" element={<VisualizerDetailPage />} />
                <Route path="/visualizer" element={<Navigate to="/visualizers" replace />} />
                <Route path="/support" element={<SupportCreatorPage />} />
                <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
                <Route
                  path="*"
                  element={
                    <div className="flex min-h-[calc(100vh-4.5rem)] flex-col items-center justify-center px-4 text-center">
                      <p className="font-mono text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                        404
                      </p>
                      <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
                        Page not found
                      </h1>
                      <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
                        The page you&apos;re looking for doesn&apos;t exist or has been moved.
                      </p>
                      <div className="mt-6 flex items-center gap-3">
                        <Link to="/" className="button-primary text-xs font-semibold !py-2 !px-4">
                          Go Home
                        </Link>
                        <Link to="/topics" className="button-secondary text-xs font-semibold !py-2 !px-4">
                          Browse Topics
                        </Link>
                      </div>
                    </div>
                  }
                />
              </Routes>
            </Suspense>
          </div>
        </ErrorBoundary>
        </div>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;

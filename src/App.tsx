import { QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { setUnauthorizedHandler } from "./api/client";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { OfflineBanner } from "./components/OfflineBanner";
import { Spinner } from "./components/Spinner";
import { AUTH_ME_QUERY_KEY, createAppQueryClient } from "./lib/queryClient";
import { NotFoundPage } from "./routes/NotFoundPage";
import {
  OnboardingRoute,
  ProtectedRoute,
  PublicOnlyRoute,
  RootRedirect,
} from "./routes/RouteGuards";

const LoginPage = lazy(() =>
  import("./features/auth/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("./features/auth/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const OnboardingPage = lazy(() =>
  import("./features/onboarding/OnboardingPage").then((m) => ({
    default: m.OnboardingPage,
  })),
);
const HomePage = lazy(() =>
  import("./pages/HomePage").then((m) => ({ default: m.HomePage })),
);
const PracticeHubPage = lazy(() =>
  import("./pages/PracticeHubPage").then((m) => ({ default: m.PracticeHubPage })),
);
const PracticeSessionPage = lazy(() =>
  import("./pages/PracticeSessionPage").then((m) => ({
    default: m.PracticeSessionPage,
  })),
);
const MistakeBankPage = lazy(() =>
  import("./pages/MistakeBankPage").then((m) => ({ default: m.MistakeBankPage })),
);
const StudyPage = lazy(() =>
  import("./features/study/StudyPage").then((m) => ({ default: m.StudyPage })),
);
const QuizSetupPage = lazy(() =>
  import("./features/quiz/QuizSetupPage").then((m) => ({
    default: m.QuizSetupPage,
  })),
);
const QuizHistoryPage = lazy(() =>
  import("./features/quiz/QuizHistoryPage").then((m) => ({
    default: m.QuizHistoryPage,
  })),
);
const QuizTakePage = lazy(() =>
  import("./features/quiz/QuizTakePage").then((m) => ({ default: m.QuizTakePage })),
);
const QuizResultPage = lazy(() =>
  import("./features/quiz/QuizResultPage").then((m) => ({
    default: m.QuizResultPage,
  })),
);
const LibraryPage = lazy(() =>
  import("./features/library/LibraryPage").then((m) => ({
    default: m.LibraryPage,
  })),
);
const LibraryDetailPage = lazy(() =>
  import("./features/library/LibraryDetailPage").then((m) => ({
    default: m.LibraryDetailPage,
  })),
);
const LeechesPage = lazy(() =>
  import("./features/leeches/LeechesPage").then((m) => ({
    default: m.LeechesPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import("./features/analytics/AnalyticsPage").then((m) => ({
    default: m.AnalyticsPage,
  })),
);
const ProgressPage = lazy(() =>
  import("./features/progress/ProgressPage").then((m) => ({
    default: m.ProgressPage,
  })),
);
const ProfilePage = lazy(() =>
  import("./pages/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  })),
);
const SettingsPage = lazy(() =>
  import("./features/settings/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--accent-saffron-text)]">
      <Spinner size="lg" label="Loading screen" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<OnboardingRoute />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<HomePage />} />
          <Route path="/home" element={<Navigate to="/dashboard" replace />} />

          <Route path="/practice" element={<PracticeHubPage />} />
          <Route path="/practice/mistakes" element={<MistakeBankPage />} />
          <Route path="/practice/:track" element={<PracticeSessionPage />} />
          <Route
            path="/practice/:track/mistakes"
            element={<PracticeSessionPage mistakesOnly />}
          />

          <Route path="/study" element={<StudyPage />} />
          <Route path="/quiz" element={<QuizSetupPage />} />
          <Route path="/quiz/history" element={<QuizHistoryPage />} />
          <Route path="/quiz/:id" element={<QuizTakePage />} />
          <Route path="/quiz/:id/result" element={<QuizResultPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/vault" element={<Navigate to="/library" replace />} />
          <Route path="/library/:id" element={<LibraryDetailPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/leeches" element={<LeechesPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const [queryClient] = useState(() => createAppQueryClient());

  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <OfflineBanner />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}

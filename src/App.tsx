import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { setUnauthorizedHandler } from "./api/client";
import { DevStatusBadge } from "./components/DevStatusBadge";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { OfflineBanner } from "./components/OfflineBanner";
import { AnalyticsPage } from "./features/analytics/AnalyticsPage";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { LeechesPage } from "./features/leeches/LeechesPage";
import { LibraryDetailPage } from "./features/library/LibraryDetailPage";
import { LibraryPage } from "./features/library/LibraryPage";
import { OnboardingPage } from "./features/onboarding/OnboardingPage";
import { QuizHistoryPage } from "./features/quiz/QuizHistoryPage";
import { QuizResultPage } from "./features/quiz/QuizResultPage";
import { QuizSetupPage } from "./features/quiz/QuizSetupPage";
import { QuizTakePage } from "./features/quiz/QuizTakePage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { StudyPage } from "./features/study/StudyPage";
import { AUTH_ME_QUERY_KEY, createAppQueryClient } from "./lib/queryClient";
import { NotFoundPage } from "./routes/NotFoundPage";
import {
  OnboardingRoute,
  ProtectedRoute,
  PublicOnlyRoute,
  RootRedirect,
} from "./routes/RouteGuards";

export function AppRoutes() {
  return (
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
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/study" element={<StudyPage />} />
        <Route path="/quiz" element={<QuizSetupPage />} />
        <Route path="/quiz/history" element={<QuizHistoryPage />} />
        <Route path="/quiz/:id" element={<QuizTakePage />} />
        <Route path="/quiz/:id/result" element={<QuizResultPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/library/:id" element={<LibraryDetailPage />} />
        <Route path="/leeches" element={<LeechesPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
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
          <DevStatusBadge />
        </BrowserRouter>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}

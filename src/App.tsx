import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { setUnauthorizedHandler } from "./api/client";
import { DevStatusBadge } from "./components/DevStatusBadge";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { OnboardingPage } from "./features/onboarding/OnboardingPage";
import { StudyPlaceholderPage } from "./features/study/StudyPlaceholderPage";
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
        <Route path="/study" element={<StudyPlaceholderPage />} />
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
      <BrowserRouter>
        <AppRoutes />
        <DevStatusBadge />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

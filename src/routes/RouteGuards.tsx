import { Navigate, Outlet } from "react-router";
import { Spinner } from "../components/Spinner";
import { useAuth } from "../features/auth/useAuth";

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center text-indigo-600 dark:text-indigo-400">
      <Spinner size="lg" label="Checking session" />
    </div>
  );
}

/** Routes only accessible when logged OUT (/login, /register). */
export function PublicOnlyRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <FullPageLoader />;
  }
  if (user) {
    return (
      <Navigate
        to={user.preferences.onboarding_completed ? "/dashboard" : "/onboarding"}
        replace
      />
    );
  }
  return <Outlet />;
}

/** Routes for authenticated users who have NOT completed onboarding yet (/onboarding). */
export function OnboardingRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <FullPageLoader />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.preferences.onboarding_completed) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
}

/** Routes for authenticated users who HAVE completed onboarding (/dashboard, /study). */
export function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <FullPageLoader />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!user.preferences.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }
  return <Outlet />;
}

/** Root index redirect based on current session & onboarding status. */
export function RootRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <FullPageLoader />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={user.preferences.onboarding_completed ? "/dashboard" : "/onboarding"}
      replace
    />
  );
}

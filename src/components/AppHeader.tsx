import { Link, useLocation, useNavigate } from "react-router";
import {
  useAuth,
  useLogoutMutation,
  useUpdatePreferencesMutation,
} from "../features/auth/useAuth";
import { Button } from "./Button";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/quiz", label: "Quiz" },
  { to: "/library", label: "Library" },
  { to: "/leeches", label: "Leeches" },
  { to: "/analytics", label: "Analytics" },
  { to: "/settings", label: "Settings" },
];

export function AppHeader() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const logoutMutation = useLogoutMutation();
  const updatePrefs = useUpdatePreferencesMutation();

  const isDark = user?.preferences.dark_mode ?? false;

  function handleToggleDark() {
    updatePrefs.mutate({ dark_mode: !isDark });
  }

  function handleLogout() {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate("/login", { replace: true });
      },
    });
  }

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <Link
            to="/dashboard"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            LexiSprint SSC
          </Link>
          <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                location.pathname === item.to ||
                (item.to !== "/dashboard" && location.pathname.startsWith(item.to));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleToggleDark}
            disabled={updatePrefs.isPending}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? "Light mode" : "Dark mode"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            isLoading={logoutMutation.isPending}
          >
            Logout
          </Button>
        </div>
      </div>
    </header>
  );
}

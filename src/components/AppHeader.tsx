import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router";
import { fetchPracticeHome } from "../api/endpoints";
import {
  useAuth,
  useLogoutMutation,
  useUpdatePreferencesMutation,
} from "../features/auth/useAuth";
import { Button } from "./Button";

interface NavItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon?: string;
  matchPrefix: string[];
  excludePrefix?: string[];
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Home", matchPrefix: ["/dashboard", "/home"] },
  {
    to: "/practice",
    label: "Practice",
    matchPrefix: ["/practice", "/quiz", "/study"],
    excludePrefix: ["/practice/mistakes"],
  },
  {
    to: "/library",
    label: "Word Vault",
    matchPrefix: ["/library", "/vault", "/practice/mistakes", "/leeches"],
  },
  {
    to: "/progress",
    label: "Profile & Stats",
    matchPrefix: ["/progress", "/profile", "/analytics", "/settings"],
  },
];

const MOBILE_TABS: NavItem[] = [
  { to: "/dashboard", label: "Home", icon: "⌂", matchPrefix: ["/dashboard", "/home"] },
  {
    to: "/practice",
    label: "Practice",
    icon: "⚡",
    matchPrefix: ["/practice", "/quiz", "/study"],
    excludePrefix: ["/practice/mistakes"],
  },
  {
    to: "/library",
    label: "Word Vault",
    icon: "▤",
    matchPrefix: ["/library", "/vault", "/practice/mistakes", "/leeches"],
  },
  {
    to: "/progress",
    label: "Profile",
    icon: "◔",
    matchPrefix: ["/progress", "/profile", "/analytics", "/settings"],
  },
];

function isPathActive(
  pathname: string,
  prefixes: string[],
  excludePrefixes: string[] = [],
) {
  if (
    excludePrefixes.some(
      (ex) => pathname === ex || pathname.startsWith(`${ex}/`),
    )
  ) {
    return false;
  }
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function AppHeader() {
  const { user, streak, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const logoutMutation = useLogoutMutation();
  const updatePrefs = useUpdatePreferencesMutation();

  const homeQuery = useQuery({
    queryKey: ["practice", "home"],
    queryFn: fetchPracticeHome,
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const isDark = user?.preferences.dark_mode ?? false;
  const liveXp = homeQuery.data?.xp_total ?? user?.xp_total ?? 0;
  const liveStreak = homeQuery.data?.streak.current ?? streak?.current ?? 0;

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
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-5">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 rounded-lg text-lg font-bold tracking-tight text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-saffron)] text-sm font-black text-[var(--text-on-saffron)] shadow-xs"
              >
                ⚡
              </span>
              <span className="font-display">LexiSprint</span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 lg:flex"
            >
              {DESKTOP_NAV_ITEMS.map((item) => {
                const active = isPathActive(
                  location.pathname,
                  item.matchPrefix,
                  item.excludePrefix,
                );
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={`min-h-[38px] inline-flex items-center rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)] ${
                      active
                        ? "bg-[var(--accent-saffron-soft)] text-[var(--accent-saffron-text)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Live XP + Streak chips */}
            <div className="hidden items-center gap-1.5 sm:flex">
              <span
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full bg-[var(--accent-saffron-soft)] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[var(--accent-saffron-text)]"
                title="Total XP"
              >
                <span aria-hidden="true">★</span>
                <span>{liveXp} XP</span>
              </span>
              <span
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full bg-[var(--accent-coral-soft)] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[var(--accent-coral-text)]"
                title="Current study streak"
              >
                <span aria-hidden="true">🔥</span>
                <span>{liveStreak}d</span>
              </span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleToggleDark}
              disabled={updatePrefs.isPending}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              <span aria-hidden="true">{isDark ? "☀" : "🌙"}</span>
              <span className="hidden lg:inline">
                {isDark ? "Light mode" : "Dark mode"}
              </span>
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

      {/* Mobile & tablet bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-4 gap-1 px-1 py-1.5">
          {MOBILE_TABS.map((tab) => {
            const active = isPathActive(
              location.pathname,
              tab.matchPrefix,
              tab.excludePrefix,
            );
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--accent-saffron-soft)] text-[var(--accent-saffron-text)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  {tab.icon}
                </span>
                <span className="mt-0.5 truncate">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

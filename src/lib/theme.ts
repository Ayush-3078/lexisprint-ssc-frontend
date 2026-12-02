export const THEME_STORAGE_KEY = "lexisprint_theme";

export function resolveSystemDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia("(prefers-color-scheme: dark)")?.matches);
}

export function resolveStoredThemePreference(): "dark" | "light" | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      return saved;
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return null;
}

export function applyDarkClass(isDark: boolean): void {
  if (typeof document === "undefined") {
    return;
  }
  const root = document.documentElement;
  if (isDark) {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getInitialDarkPreference(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const stored = resolveStoredThemePreference();
  if (stored) {
    return stored === "dark";
  }
  return document.documentElement.classList.contains("dark") || resolveSystemDark();
}

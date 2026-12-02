import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import {
  clampGaze,
  deriveAuthMascotMood,
  evaluatePasswordStrength,
  mapFriendlyAuthError,
  validateEmail,
  validateLoginPassword,
  validateRegisterPassword,
} from "../features/auth/authValidation";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { createAppQueryClient } from "../lib/queryClient";
import { THEME_STORAGE_KEY, applyDarkClass, getInitialDarkPreference } from "../lib/theme";

async function expectNoAxe(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(results.violations).toEqual([]);
}

/**
 * Mirrors the synchronous inline script in frontend/index.html that runs before React mounts.
 */
function runBootThemeScript(savedValue: string | null, systemDark: boolean) {
  localStorage.clear();
  if (savedValue !== null) {
    localStorage.setItem(THEME_STORAGE_KEY, savedValue);
  }
  const root = document.documentElement;
  root.classList.remove("dark");
  root.style.colorScheme = "";

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" ? systemDark : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });

  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  const prefersDark =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = saved === "dark" || (!saved && prefersDark);
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
}

describe("Step 10 Auth Experience — unit logic, mascot, theme, and axe", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "";
  });

  afterEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    vi.restoreAllMocks();
  });

  it("evaluates local password strength levels accurately", () => {
    expect(evaluatePasswordStrength("")).toMatchObject({ score: 0, label: "Empty" });
    expect(evaluatePasswordStrength("abc")).toMatchObject({ score: 1, label: "Weak" });
    expect(evaluatePasswordStrength("abcdefgh")).toMatchObject({ score: 1, label: "Weak" });
    expect(evaluatePasswordStrength("Abcdefgh")).toMatchObject({ score: 2, label: "Fair" });
    expect(evaluatePasswordStrength("Abcdefg1")).toMatchObject({ score: 3, label: "Good" });
    expect(evaluatePasswordStrength("StrongPass!2026")).toMatchObject({
      score: 4,
      label: "Strong",
    });
  });

  it("validates email/passwords and maps backend or offline errors cleanly", () => {
    expect(validateEmail("")).toBe("Email is required.");
    expect(validateEmail("not-an-email")).toBe("Enter a valid email address.");
    expect(validateEmail("aspirant@example.com")).toBeUndefined();

    expect(validateLoginPassword("")).toBe("Password is required.");
    expect(validateLoginPassword("x")).toBeUndefined();

    expect(validateRegisterPassword("short")).toBe("Password must be at least 8 characters.");
    expect(validateRegisterPassword("ValidPass9")).toBeUndefined();

    const netMsg = mapFriendlyAuthError(new TypeError("Failed to fetch"));
    expect(String(netMsg)).toMatch(/Cannot connect to LexiSprint right now/i);
  });

  it("drives Spark mascot state machine cleanly across idle, watching, shy, peeking, oops, happy", () => {
    expect(
      deriveAuthMascotMood({
        success: false,
        hasError: false,
        passwordFocused: false,
        passwordVisible: false,
        emailFocused: false,
      }),
    ).toBe("idle");

    expect(
      deriveAuthMascotMood({
        success: false,
        hasError: false,
        passwordFocused: false,
        passwordVisible: false,
        emailFocused: true,
      }),
    ).toBe("watching");

    expect(
      deriveAuthMascotMood({
        success: false,
        hasError: true,
        passwordFocused: true,
        passwordVisible: false,
        emailFocused: false,
      }),
    ).toBe("shy");

    expect(
      deriveAuthMascotMood({
        success: false,
        hasError: false,
        passwordFocused: true,
        passwordVisible: true,
        emailFocused: false,
      }),
    ).toBe("peeking");

    expect(
      deriveAuthMascotMood({
        success: false,
        hasError: true,
        passwordFocused: false,
        passwordVisible: false,
        emailFocused: false,
      }),
    ).toBe("oops");

    expect(
      deriveAuthMascotMood({
        success: true,
        hasError: true,
        passwordFocused: true,
        passwordVisible: false,
        emailFocused: false,
      }),
    ).toBe("happy");

    expect(clampGaze(5)).toBe(1);
    expect(clampGaze(-4)).toBe(-1);
    expect(clampGaze(Number.NaN)).toBe(0);
  });

  it("applies no-flash boot theme logic and persists preference", () => {
    runBootThemeScript(null, true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    runBootThemeScript("light", true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

    applyDarkClass(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(getInitialDarkPreference()).toBe(true);
  });

  it("interacts with mascot moods, blur validation, focus management, Caps Lock, and strength meter", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn());

    const { unmount } = render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const mascot = screen.getByTestId("spark-mascot");
    expect(mascot).toHaveAttribute("data-mood", "idle");

    const emailInput = screen.getByLabelText("Email");
    const passwordInput = screen.getByLabelText("Password");

    await user.click(emailInput);
    expect(mascot).toHaveAttribute("data-mood", "watching");
    await user.type(emailInput, "bad");
    await user.tab(); // blur email
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();

    await user.click(passwordInput);
    expect(mascot).toHaveAttribute("data-mood", "shy");

    fireEvent.keyDown(passwordInput, { key: "A", modifierCapsLock: true });
    expect(screen.getByText(/Caps Lock is on/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Show password/i }));
    expect(mascot).toHaveAttribute("data-mood", "peeking");

    // Submit empty password -> focuses first invalid field (email)
    await user.click(screen.getByRole("button", { name: /^Sign in$/i }));
    expect(document.activeElement).toBe(emailInput);
    expect(screen.getByTestId("spark-mascot")).toHaveAttribute("data-mood", "oops");
    unmount();

    render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.type(screen.getByLabelText("Password"), "StrongPass!2026");
    expect(screen.getByText("Strong")).toBeInTheDocument();
  });

  it("passes axe-core checks on /login and /register in both light and dark modes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            error: { code: "not_authenticated", message: "Not logged in", details: null },
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    for (const isDark of [false, true]) {
      applyDarkClass(isDark);
      for (const route of ["/login", "/register"]) {
        const view = render(
          <QueryClientProvider client={createAppQueryClient()}>
            <MemoryRouter initialEntries={[route]}>
              <AppRoutes />
            </MemoryRouter>
          </QueryClientProvider>,
        );
        await waitFor(() => {
          expect(screen.getByLabelText("Email")).toBeInTheDocument();
        });
        await expectNoAxe(view.container);
        view.unmount();
      }
    }
  }, 15000);
});

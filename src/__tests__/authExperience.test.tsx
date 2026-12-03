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
  validateConfirmPassword,
  validateEmail,
  validateLoginPassword,
  validateOtpCode,
  validateRegisterPassword,
} from "../features/auth/authValidation";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { ProfilePage } from "../pages/ProfilePage";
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

    expect(validateOtpCode("")).toBe("Enter the 6-digit verification code.");
    expect(validateOtpCode("123")).toBe("Verification code must be 6 digits.");
    expect(validateOtpCode("123456")).toBeUndefined();

    expect(validateConfirmPassword("Secret123!", "")).toBe("Please confirm your password.");
    expect(validateConfirmPassword("Secret123!", "Mismatch1!")).toBe("Passwords do not match.");
    expect(validateConfirmPassword("Secret123!", "Secret123!")).toBeUndefined();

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

    // 3-step verified OTP registration flow: Email -> 6-digit OTP -> Password + Confirm
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/auth/register/request-otp/")) {
          return new Response(
            JSON.stringify({
              detail: "6-digit verification code sent.",
              email: "riya@example.com",
              expires_in_seconds: 600,
              resend_cooldown_seconds: 20,
              delivery_mode: "dev_console",
              dev_otp_preview: "482913",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/api/auth/register/verify-otp/")) {
          return new Response(
            JSON.stringify({
              verified: true,
              email: "riya@example.com",
              verification_token: "tok_verified_1234567890",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // Submitting with blank First name & Surname shows required validation errors
    await user.click(screen.getByRole("button", { name: /Send 6-digit code/i }));
    expect(screen.getByText("First name is required.")).toBeInTheDocument();
    expect(screen.getByText("Surname is required.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("First name"), "Riya");
    await user.type(screen.getByLabelText("Surname"), "Sharma");
    await user.type(screen.getByLabelText("Email"), "riya@example.com");
    await user.click(screen.getByRole("button", { name: /Send 6-digit code/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Verify your email/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Auto-fill/i }));
    await user.click(screen.getByRole("button", { name: /Verify code/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Set your password/i })).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/^Create password$/i), "StrongPass!2026");
    expect(screen.getByText("Strong")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Confirm password$/i), "Mismatch!2026");
    await user.tab();
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
  });

  it("renders separate Profile page with verified badge and learner goals", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/auth/me/") {
          return new Response(
            JSON.stringify({
              user: {
                id: 7,
                email: "riya@example.com",
                email_verified: true,
                name: "Riya Sharma",
                display_name: "Riya",
                xp_total: 150,
                date_joined: "2026-12-01T00:00:00Z",
                preferences: {
                  target_exam: "both",
                  daily_new_limit: 20,
                  daily_review_limit: 100,
                  desired_retention: 0.9,
                  daily_goal_xp: 50,
                  dark_mode: false,
                  onboarding_completed: true,
                  created_at: "2026-12-01T00:00:00Z",
                  updated_at: "2026-12-01T00:00:00Z",
                },
                profile: {
                  learning_reason: "daily_fluency",
                  current_level: "intermediate",
                  focus_tracks: ["idioms", "synonyms"],
                  known_topics_note: "Basic verbs",
                  learning_goals_note: "Fluent everyday idioms",
                  weekly_study_days: 5,
                  daily_minutes_goal: 20,
                },
              },
              streak: { current: 4, longest: 6, last_study_date: "2026-12-02" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/✓ Email Verified/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText("First name")).toHaveValue("Riya");
    expect(screen.getByLabelText("Surname")).toHaveValue("Sharma");
    expect(screen.getByLabelText("Display name (Greeting)")).toHaveValue("Riya");
    expect(screen.getByDisplayValue("Basic verbs")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Fluent everyday idioms")).toBeInTheDocument();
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

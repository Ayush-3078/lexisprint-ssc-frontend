import { ApiError } from "../../api/client";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRequiredName(
  rawValue: string,
  fieldLabel: string,
): string | undefined {
  if (!rawValue.trim()) return `${fieldLabel} is required.`;
  return undefined;
}

export function validateEmail(rawEmail: string): string | undefined {
  const trimmed = rawEmail.trim();
  if (!trimmed) return "Email is required.";
  if (!EMAIL_REGEX.test(trimmed)) return "Enter a valid email address.";
  return undefined;
}

export function validateLoginPassword(password: string): string | undefined {
  if (!password) return "Password is required.";
  return undefined;
}

export function validateRegisterPassword(password: string): string | undefined {
  if (!password) return "Password is required.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  return undefined;
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | undefined {
  if (!confirmPassword) return "Please confirm your password.";
  if (password !== confirmPassword) return "Passwords do not match.";
  return undefined;
}

export function validateOtpCode(otp: string): string | undefined {
  const cleaned = otp.trim();
  if (!cleaned) return "Enter the 6-digit verification code.";
  if (!/^\d{6}$/.test(cleaned)) return "Verification code must be 6 digits.";
  return undefined;
}

/**
 * Map raw network or HTTP errors to user-friendly auth messages while
 * preserving explicit server validation and credential copy.
 */
export function mapFriendlyAuthError(err: unknown): unknown {
  if (!err) return null;
  if (err instanceof ApiError) {
    if (err.status >= 500) {
      return "We hit a snag reaching our servers. Please try again in a moment.";
    }
    if (err.status === 429) {
      return "Too many attempts right now. Please pause for a minute and try again.";
    }
    return err;
  }
  if (err instanceof TypeError || (err instanceof Error && /fetch|network/i.test(err.message))) {
    return "Cannot connect to LexiSprint right now. Check that the backend server is running.";
  }
  return err;
}

export function prefersReducedMotion(): boolean {
  return Boolean(
    typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)")?.matches,
  );
}

export type AuthSparkMood =
  | "idle"
  | "watching"
  | "shy"
  | "peeking"
  | "happy"
  | "oops"
  | "sleepy";

export interface AuthMascotContext {
  success: boolean;
  hasError: boolean;
  passwordFocused: boolean;
  passwordVisible: boolean;
  emailFocused: boolean;
}

/**
 * Pure state machine mapping auth form interaction into Spark's mood.
 */
export function deriveAuthMascotMood(ctx: AuthMascotContext): AuthSparkMood {
  if (ctx.success) return "happy";
  if (ctx.passwordFocused) return ctx.passwordVisible ? "peeking" : "shy";
  if (ctx.hasError) return "oops";
  if (ctx.emailFocused) return "watching";
  return "idle";
}

export function clampGaze(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Empty" | "Weak" | "Fair" | "Good" | "Strong";
  checks: {
    minLength: boolean;
    hasLowerAndUpper: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

/**
 * Pure local password strength evaluation (zero network calls or tracking).
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasLowerAndUpper = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  if (!password) {
    return {
      score: 0,
      label: "Empty",
      checks: { minLength, hasLowerAndUpper, hasNumber, hasSymbol },
    };
  }

  let points = 0;
  if (minLength) points += 1;
  if (password.length >= 12) points += 1;
  if (hasLowerAndUpper) points += 1;
  if (hasNumber || hasSymbol) points += 1;
  if (hasNumber && hasSymbol) points += 1;

  const score = Math.max(1, Math.min(4, points === 5 ? 4 : points)) as 1 | 2 | 3 | 4;
  const labels: Record<1 | 2 | 3 | 4, PasswordStrengthResult["label"]> = {
    1: "Weak",
    2: "Fair",
    3: "Good",
    4: "Strong",
  };

  return {
    score,
    label: labels[score],
    checks: { minLength, hasLowerAndUpper, hasNumber, hasSymbol },
  };
}

/**
 * Pause briefly (<= 500ms, 0ms when reduced-motion) so the user sees the
 * Spark celebration, button checkmark, and stage card launch before navigation.
 */
export function waitForWelcomeTransition(delayMs = 480): Promise<void> {
  if (prefersReducedMotion()) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    window.setTimeout(resolve, Math.min(700, delayMs));
  });
}

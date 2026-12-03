import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent, FormEvent, KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import {
  completeOtpRegistration,
  requestRegistrationOtp,
  verifyRegistrationOtp,
} from "../../api/endpoints";
import { AuthLayout } from "../../components/AuthLayout";
import { ErrorMessage } from "../../components/ErrorMessage";
import { FloatingLabelInput } from "../../components/FloatingLabelInput";
import { PasswordField } from "../../components/PasswordField";
import {
  PrimaryButton3D,
  type PrimaryButtonState,
} from "../../components/PrimaryButton3D";
import { StrengthMeter } from "../../components/StrengthMeter";
import {
  deriveAuthMascotMood,
  mapFriendlyAuthError,
  validateConfirmPassword,
  validateEmail,
  validateOtpCode,
  validateRegisterPassword,
  validateRequiredName,
  waitForWelcomeTransition,
} from "./authValidation";
import { useDeviceStatus } from "./useAuth";

type RegisterStep = "email" | "otp" | "password";

const STEP_LABELS: Array<{ key: RegisterStep; num: string; label: string }> = [
  { key: "email", num: "1", label: "Email" },
  { key: "otp", num: "2", label: "Verify code" },
  { key: "password", num: "3", label: "Password" },
];

export function RegisterPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<RegisterStep>("email");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [verificationToken, setVerificationToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [touched, setTouched] = useState<{
    firstName?: boolean;
    lastName?: boolean;
    email?: boolean;
    otp?: boolean;
    password?: boolean;
    confirmPassword?: boolean;
  }>({});
  const [submittedStep, setSubmittedStep] = useState<RegisterStep | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);

  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState<unknown>(null);
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<"brevo" | "dev_console">("dev_console");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);

  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [welcomeActive, setWelcomeActive] = useState(false);

  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const deviceStatusQuery = useDeviceStatus(step === "email");
  const savedMember =
    deviceStatusQuery.data?.recognized && deviceStatusQuery.data.member
      ? deviceStatusQuery.data.member
      : null;

  useEffect(() => {
    if (resendCooldown <= 0 && expirySeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown, expirySeconds]);

  const otpJoined = otpDigits.join("");
  const firstNameError =
    touched.firstName || submittedStep === "email"
      ? validateRequiredName(firstName, "First name")
      : undefined;
  const lastNameError =
    touched.lastName || submittedStep === "email"
      ? validateRequiredName(lastName, "Surname")
      : undefined;
  const emailError =
    touched.email || submittedStep === "email" ? validateEmail(email) : undefined;
  const otpError =
    touched.otp || submittedStep === "otp" ? validateOtpCode(otpJoined) : undefined;
  const passwordError =
    touched.password || submittedStep === "password"
      ? validateRegisterPassword(password)
      : undefined;
  const confirmError =
    touched.confirmPassword || submittedStep === "password"
      ? validateConfirmPassword(password, confirmPassword)
      : undefined;

  const isFirstNameValid = !validateRequiredName(firstName, "First name") && firstName.trim().length > 0;
  const isLastNameValid = !validateRequiredName(lastName, "Surname") && lastName.trim().length > 0;
  const isEmailValid = !validateEmail(email) && email.trim().length > 0;
  const isPasswordValid = !validateRegisterPassword(password);
  const isConfirmValid =
    confirmPassword.length > 0 && !validateConfirmPassword(password, confirmPassword);

  const hasVisibleError = Boolean(
    firstNameError ||
      lastNameError ||
      emailError ||
      otpError ||
      passwordError ||
      confirmError ||
      serverError,
  );
  const mascotMood = deriveAuthMascotMood({
    success: welcomeActive,
    hasError: hasVisibleError,
    passwordFocused,
    passwordVisible,
    emailFocused: emailFocused || step === "otp",
  });

  const buttonState: PrimaryButtonState = welcomeActive
    ? "success"
    : isPending
      ? "loading"
      : "idle";

  const emailGazeX = emailFocused
    ? Math.min(1, Math.max(-0.85, (Math.min(email.length, 28) / 28) * 1.7 - 0.85))
    : 0;

  async function handleRequestOtp(e?: FormEvent) {
    e?.preventDefault();
    setSubmittedStep("email");
    setTouched((prev) => ({
      ...prev,
      firstName: true,
      lastName: true,
      email: true,
    }));
    setServerError(null);

    const firstErr = validateRequiredName(firstName, "First name");
    const lastErr = validateRequiredName(lastName, "Surname");
    const err = validateEmail(email);
    if (firstErr || lastErr || err) {
      setShakeNonce((n) => n + 1);
      if (firstErr) {
        firstNameRef.current?.focus();
      } else if (lastErr) {
        lastNameRef.current?.focus();
      } else {
        emailRef.current?.focus();
      }
      return;
    }

    setIsPending(true);
    try {
      const res = await requestRegistrationOtp({
        email: email.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      });
      setEmail(res.email);
      setDeliveryMode(res.delivery_mode);
      setDevOtpPreview(res.dev_otp_preview ?? null);
      setResendCooldown(res.resend_cooldown_seconds);
      setExpirySeconds(res.expires_in_seconds);
      setOtpDigits(["", "", "", "", "", ""]);
      setSubmittedStep(null);
      setStep("otp");
      window.setTimeout(() => otpRefs.current[0]?.focus(), 60);
    } catch (apiErr) {
      setServerError(apiErr);
      setShakeNonce((n) => n + 1);
    } finally {
      setIsPending(false);
    }
  }

  function handleOtpChange(index: number, raw: string) {
    setServerError(null);
    const digitsOnly = raw.replace(/\D/g, "");
    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (digitsOnly.length > 1) {
      const chars = digitsOnly.slice(0, 6).split("");
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i += 1) {
          if (chars[i] !== undefined) next[i] = chars[i];
        }
        return next;
      });
      const focusIdx = Math.min(5, chars.length);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digitsOnly;
      return next;
    });
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    pasted.split("").forEach((ch, idx) => {
      next[idx] = ch;
    });
    setOtpDigits(next);
    otpRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setSubmittedStep("otp");
    setTouched((prev) => ({ ...prev, otp: true }));
    setServerError(null);

    const err = validateOtpCode(otpJoined);
    if (err) {
      setShakeNonce((n) => n + 1);
      otpRefs.current[0]?.focus();
      return;
    }

    setIsPending(true);
    try {
      const res = await verifyRegistrationOtp({
        email: email.trim(),
        otp: otpJoined,
      });
      setVerificationToken(res.verification_token);
      setSubmittedStep(null);
      setStep("password");
      window.setTimeout(() => passwordRef.current?.focus(), 60);
    } catch (apiErr) {
      setServerError(apiErr);
      setShakeNonce((n) => n + 1);
    } finally {
      setIsPending(false);
    }
  }

  async function handleCompletePassword(e: FormEvent) {
    e.preventDefault();
    setSubmittedStep("password");
    setTouched((prev) => ({ ...prev, password: true, confirmPassword: true }));
    setServerError(null);

    const nextPassErr = validateRegisterPassword(password);
    const nextConfirmErr = validateConfirmPassword(password, confirmPassword);
    if (nextPassErr || nextConfirmErr) {
      setShakeNonce((n) => n + 1);
      if (nextPassErr) {
        passwordRef.current?.focus();
      } else {
        confirmRef.current?.focus();
      }
      return;
    }

    setIsPending(true);
    try {
      const res = await completeOtpRegistration({
        email: email.trim(),
        verification_token: verificationToken,
        password,
        confirm_password: confirmPassword,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      });
      setWelcomeActive(true);
      await waitForWelcomeTransition(420);
      navigate("/login", {
        replace: true,
        state: {
          registeredEmail: res.email,
          verifiedMessage:
            res.message || "Email verified and account created. Please sign in.",
        },
      });
    } catch (apiErr) {
      setWelcomeActive(false);
      setServerError(apiErr);
      setShakeNonce((n) => n + 1);
    } finally {
      setIsPending(false);
    }
  }

  const activeIdx = STEP_LABELS.findIndex((s) => s.key === step);
  const expiryMinutes = Math.floor(expirySeconds / 60);
  const expiryRemainder = String(expirySeconds % 60).padStart(2, "0");
  const friendlyServerError = mapFriendlyAuthError(serverError);
  const existingMemberDetected = (() => {
    if (step !== "email" || !serverError) return false;
    const parts: string[] = [];
    if (typeof friendlyServerError === "string") parts.push(friendlyServerError);
    if (serverError instanceof Error) parts.push(serverError.message);
    if (typeof serverError === "object" && serverError !== null && "details" in serverError) {
      parts.push(JSON.stringify((serverError as { details?: unknown }).details ?? ""));
    }
    return /already\s+(exists|registered)/i.test(parts.join(" "));
  })();

  return (
    <AuthLayout
      mode="register"
      title={
        step === "email"
          ? "Create your account"
          : step === "otp"
            ? "Verify your email"
            : "Set your password"
      }
      subtitle={
        step === "email"
          ? "Enter your email to receive a 6-digit verification code."
          : step === "otp"
            ? `Enter the 6-digit code sent to ${email}`
            : "Email verified! Create and confirm your password to log in."
      }
      mascotMood={mascotMood}
      gazeX={emailGazeX}
      gazeY={emailFocused ? 0.35 : 0}
      welcomeActive={welcomeActive}
      footer={
        <p className="text-center text-xs text-[var(--text-muted)]">
          Verified signup · Your preferences &amp; progress stay tied to your profile
        </p>
      }
    >
      {/* 3-step verified signup stepper */}
      <ol
        aria-label="Registration steps"
        className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-1.5 text-center"
      >
        {STEP_LABELS.map((item, idx) => {
          const done = idx < activeIdx;
          const current = idx === activeIdx;
          return (
            <li
              key={item.key}
              aria-current={current ? "step" : undefined}
              className={`flex items-center justify-center gap-1 rounded-xl px-2 py-1 text-[11px] font-semibold ${
                current
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : done
                    ? "text-[var(--accent-mint-text)]"
                    : "text-[var(--text-muted)]"
              }`}
            >
              <span className="font-mono font-bold">{done ? "✓" : item.num}.</span>
              <span>{item.label}</span>
            </li>
          );
        })}
      </ol>

      {step === "email" && (
        <form onSubmit={handleRequestOtp} noValidate className="space-y-4">
          {savedMember && !existingMemberDetected && (
            <div
              role="region"
              aria-label="Saved member on this device"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-saffron)]/35 bg-[var(--accent-saffron-soft)] px-3.5 py-2.5 text-xs"
            >
              <span className="text-[var(--text-primary)]">
                Saved member on this device:{" "}
                <strong className="text-[var(--accent-saffron-text)]">
                  {savedMember.name || savedMember.display_name}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="font-semibold text-[var(--accent-saffron-text)] hover:underline"
              >
                Sign in in 1 click →
              </button>
            </div>
          )}

          <ErrorMessage
            key={shakeNonce}
            error={friendlyServerError}
            className={serverError ? "animate-field-shake" : ""}
          />

          {existingMemberDetected && (
            <div
              role="region"
              aria-label="Existing member detected"
              className="space-y-2 rounded-xl border border-[var(--accent-saffron)]/40 bg-[var(--accent-saffron-soft)] p-3.5 text-xs"
            >
              <p className="font-semibold text-[var(--accent-saffron-text)]">
                You&apos;re already a LexiSprint member!
              </p>
              <p className="text-[var(--text-primary)]">
                An account for <span className="font-semibold">{email.trim()}</span> already
                exists. Want to sign in with this account instead?
              </p>
              <button
                type="button"
                onClick={() =>
                  navigate("/login", {
                    state: {
                      registeredEmail: email.trim(),
                      verifiedMessage:
                        "You're already a LexiSprint member — sign in with your saved details or password.",
                    },
                  })
                }
                className="rounded-lg bg-[var(--accent-saffron)] px-3 py-1.5 font-semibold text-[#111827] hover:opacity-95"
              >
                Yes, sign in as {email.trim()} →
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FloatingLabelInput
              ref={firstNameRef}
              label="First name"
              type="text"
              required
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                if (serverError) setServerError(null);
              }}
              onFocus={() => setEmailFocused(true)}
              onBlur={() => {
                setEmailFocused(false);
                setTouched((prev) => ({ ...prev, firstName: true }));
              }}
              error={firstNameError}
              isValid={isFirstNameValid}
              shake={shakeNonce > 0}
            />

            <FloatingLabelInput
              ref={lastNameRef}
              label="Surname"
              type="text"
              required
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                if (serverError) setServerError(null);
              }}
              onFocus={() => setEmailFocused(true)}
              onBlur={() => {
                setEmailFocused(false);
                setTouched((prev) => ({ ...prev, lastName: true }));
              }}
              error={lastNameError}
              isValid={isLastNameValid}
              shake={shakeNonce > 0}
            />
          </div>

          <FloatingLabelInput
            ref={emailRef}
            label="Email"
            type="email"
            required
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (serverError) setServerError(null);
            }}
            onFocus={() => setEmailFocused(true)}
            onBlur={() => {
              setEmailFocused(false);
              setTouched((prev) => ({ ...prev, email: true }));
            }}
            error={emailError}
            isValid={isEmailValid}
            shake={shakeNonce > 0}
          />

          <div className="pt-1">
            <PrimaryButton3D
              type="submit"
              state={buttonState}
              idleLabel="Send 6-digit code"
              loadingLabel="Sending code..."
              successLabel="Code sent!"
            />
          </div>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
          <ErrorMessage
            key={shakeNonce}
            error={mapFriendlyAuthError(serverError)}
            className={serverError ? "animate-field-shake" : ""}
          />

          {devOtpPreview && deliveryMode === "dev_console" && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-saffron)]/50 bg-[var(--accent-saffron-soft)] px-3.5 py-2.5 text-xs text-[var(--accent-saffron-text)]"
            >
              <span>
                Local dev preview (Brevo key not set): code{" "}
                <strong className="font-mono tracking-widest">{devOtpPreview}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setOtpDigits(devOtpPreview.split(""));
                  setServerError(null);
                }}
                className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1 font-semibold text-[var(--text-primary)] shadow-xs hover:opacity-90"
              >
                Auto-fill
              </button>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                6-digit verification code
              </span>
              {expirySeconds > 0 && (
                <span className="font-mono text-[var(--text-muted)]">
                  Expires {expiryMinutes}:{expiryRemainder}
                </span>
              )}
            </div>

            <div className="grid grid-cols-6 gap-2">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpRefs.current[idx] = el;
                  }}
                  data-testid={`otp-digit-${idx}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? "one-time-code" : "off"}
                  maxLength={6}
                  aria-label={`Verification digit ${idx + 1} of 6`}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  onPaste={handleOtpPaste}
                  className={`h-12 w-full rounded-xl border bg-[var(--bg-surface)] text-center font-mono text-lg font-bold text-[var(--text-primary)] focus:outline-none focus:ring-2 ${
                    otpError
                      ? "border-[var(--accent-coral)] focus:ring-[var(--accent-coral)]/30"
                      : "border-[var(--border-subtle)] focus:border-[var(--accent-saffron)] focus:ring-[var(--accent-saffron)]/30"
                  }`}
                />
              ))}
            </div>

            {otpError && (
              <p role="alert" className="text-xs font-medium text-[var(--accent-coral-text)]">
                {otpError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setServerError(null);
              }}
              className="font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline"
            >
              ← Change email
            </button>

            <button
              type="button"
              disabled={resendCooldown > 0 || isPending}
              onClick={() => void handleRequestOtp()}
              className="font-semibold text-[var(--accent-saffron-text)] disabled:opacity-50 hover:underline"
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
            </button>
          </div>

          <div className="pt-1">
            <PrimaryButton3D
              type="submit"
              state={buttonState}
              idleLabel="Verify code"
              loadingLabel="Verifying..."
              successLabel="Verified!"
            />
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={handleCompletePassword} noValidate className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[var(--accent-mint)]/45 bg-[var(--accent-mint-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-mint-text)]">
            <span className="truncate">✓ Verified: {email}</span>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setVerificationToken("");
                setPassword("");
                setConfirmPassword("");
              }}
              className="ml-2 shrink-0 underline"
            >
              Edit
            </button>
          </div>

          <ErrorMessage
            key={shakeNonce}
            error={mapFriendlyAuthError(serverError)}
            className={serverError ? "animate-field-shake" : ""}
          />

          <div className="space-y-2">
            <PasswordField
              inputRef={passwordRef}
              label="Create password"
              value={password}
              onChange={(val) => {
                setPassword(val);
                if (serverError) setServerError(null);
              }}
              error={passwordError}
              hint="Use at least 8 characters (letters + numbers/symbols)."
              isValid={isPasswordValid}
              shake={shakeNonce > 0}
              autoComplete="new-password"
              onFocusChange={setPasswordFocused}
              onVisibilityChange={setPasswordVisible}
              onBlurValidate={() => setTouched((prev) => ({ ...prev, password: true }))}
            />
            <StrengthMeter password={password} />
          </div>

          <PasswordField
            inputRef={confirmRef}
            label="Confirm password"
            value={confirmPassword}
            onChange={(val) => {
              setConfirmPassword(val);
              if (serverError) setServerError(null);
            }}
            error={confirmError}
            isValid={isConfirmValid}
            shake={shakeNonce > 0}
            autoComplete="new-password"
            onFocusChange={setPasswordFocused}
            onVisibilityChange={setPasswordVisible}
            onBlurValidate={() =>
              setTouched((prev) => ({ ...prev, confirmPassword: true }))
            }
          />

          <div className="pt-1">
            <PrimaryButton3D
              type="submit"
              state={buttonState}
              idleLabel="Create verified account"
              loadingLabel="Creating account..."
              successLabel="Account created!"
            />
          </div>
        </form>
      )}
    </AuthLayout>
  );
}

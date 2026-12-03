import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLocation } from "react-router";
import { AuthLayout } from "../../components/AuthLayout";
import { ErrorMessage } from "../../components/ErrorMessage";
import { FloatingLabelInput } from "../../components/FloatingLabelInput";
import { PasswordField } from "../../components/PasswordField";
import {
  PrimaryButton3D,
  type PrimaryButtonState,
} from "../../components/PrimaryButton3D";
import {
  deriveAuthMascotMood,
  mapFriendlyAuthError,
  validateEmail,
  validateLoginPassword,
  waitForWelcomeTransition,
} from "./authValidation";
import {
  useDeviceLoginMutation,
  useDeviceStatus,
  useForgetDeviceMutation,
  useLoginMutation,
} from "./useAuth";

function getInitials(name: string, email: string): string {
  const clean = name.trim();
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }
  return (email.trim()[0] ?? "L").toUpperCase();
}

export function LoginPage() {
  const location = useLocation();
  const routeState =
    (location.state as {
      registeredEmail?: string;
      verifiedMessage?: string;
    } | null) ?? null;

  const [email, setEmail] = useState(() => routeState?.registeredEmail ?? "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [saveDetailsOnly, setSaveDetailsOnly] = useState(false);
  const [useAnotherAccount, setUseAnotherAccount] = useState(() =>
    Boolean(routeState?.registeredEmail),
  );
  const [deviceRemovedMessage, setDeviceRemovedMessage] = useState<string | null>(null);
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean }>({});
  const [submitted, setSubmitted] = useState(false);
  const [shakeNonce, setShakeNonce] = useState(0);

  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [welcomeActive, setWelcomeActive] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const deviceStatusQuery = useDeviceStatus();
  const savedMember =
    deviceStatusQuery.data?.recognized && deviceStatusQuery.data.member
      ? deviceStatusQuery.data.member
      : null;
  const showingSavedMemberCard = Boolean(savedMember) && !useAnotherAccount;

  const loginMutation = useLoginMutation({
    onBeforeCommit: async () => {
      setWelcomeActive(true);
      await waitForWelcomeTransition(480);
    },
  });

  const deviceLoginMutation = useDeviceLoginMutation({
    onBeforeCommit: async () => {
      setWelcomeActive(true);
      await waitForWelcomeTransition(480);
    },
  });

  const forgetDeviceMutation = useForgetDeviceMutation();

  const emailError = touched.email || submitted ? validateEmail(email) : undefined;
  const passwordError =
    touched.password || submitted ? validateLoginPassword(password) : undefined;

  const isEmailValid = !validateEmail(email) && email.trim().length > 0;
  const isPasswordValid = !validateLoginPassword(password);

  const activeServerError = showingSavedMemberCard
    ? deviceLoginMutation.error || forgetDeviceMutation.error
    : loginMutation.error;

  const hasVisibleError = Boolean(
    showingSavedMemberCard
      ? activeServerError
      : emailError || passwordError || activeServerError,
  );
  const mascotMood = deriveAuthMascotMood({
    success: welcomeActive,
    hasError: hasVisibleError,
    passwordFocused,
    passwordVisible,
    emailFocused,
  });

  const buttonState: PrimaryButtonState = welcomeActive
    ? "success"
    : loginMutation.isPending || deviceLoginMutation.isPending
      ? "loading"
      : "idle";

  const emailGazeX = emailFocused
    ? Math.min(1, Math.max(-0.85, (Math.min(email.length, 28) / 28) * 1.7 - 0.85))
    : 0;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setTouched({ email: true, password: true });

    const nextEmailErr = validateEmail(email);
    const nextPasswordErr = validateLoginPassword(password);

    if (nextEmailErr || nextPasswordErr) {
      setShakeNonce((n) => n + 1);
      if (nextEmailErr) {
        emailRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    loginMutation.mutate({
      email: email.trim(),
      password,
      remember_me: rememberMe,
      save_member_details: rememberMe || saveDetailsOnly,
    });
  }

  function handleSavedMemberSignIn() {
    setDeviceRemovedMessage(null);
    deviceLoginMutation.mutate({ keep_signed_in: rememberMe });
  }

  function handleForgetSavedMember() {
    forgetDeviceMutation.mutate(undefined, {
      onSuccess: () => {
        setUseAnotherAccount(true);
        setDeviceRemovedMessage(
          "Saved member details were removed from this device. Sign in with your email and password below.",
        );
      },
    });
  }

  const savedFirstName =
    savedMember?.first_name?.trim() ||
    savedMember?.display_name?.trim() ||
    savedMember?.name?.trim() ||
    "Member";

  return (
    <AuthLayout
      mode="login"
      title={
        showingSavedMemberCard
          ? `Welcome back, ${savedFirstName}`
          : "Sign in to your account"
      }
      subtitle={
        showingSavedMemberCard
          ? "You're already a LexiSprint member and your details are saved on this device."
          : "Pick up your daily word streak and active recall drills."
      }
      mascotMood={mascotMood}
      gazeX={emailGazeX}
      gazeY={emailFocused ? 0.35 : 0}
      welcomeActive={welcomeActive}
      footer={
        <p className="text-center text-xs text-[var(--text-muted)]">
          Encrypted device sessions · No passwords stored in browser storage
        </p>
      }
    >
      {showingSavedMemberCard && savedMember ? (
        <div className="space-y-4">
          <ErrorMessage
            key={shakeNonce}
            error={mapFriendlyAuthError(activeServerError)}
            className={activeServerError ? "animate-field-shake" : ""}
          />

          <div className="space-y-3 rounded-2xl border border-[var(--accent-saffron)]/40 bg-[var(--bg-elevated)]/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-mint-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-mint-text)]">
                ✓ Saved Member Details
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {savedMember.device_label}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-saffron)] font-display text-sm font-bold text-[#111827]"
              >
                {getInitials(savedMember.name || savedMember.display_name, savedMember.email)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {savedMember.name || savedMember.display_name}
                </p>
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {savedMember.email}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-primary)]">
              You&apos;re a LexiSprint member and your sign-in details are saved on this device.
              Want to use these details to sign in?
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-saffron)]"
            />
            <span>
              <span className="block text-xs font-semibold text-[var(--text-primary)]">
                Keep me signed in on this device
              </span>
              <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
                Stay signed in automatically across browser restarts (up to 90 days).
              </span>
            </span>
          </label>

          <PrimaryButton3D
            type="button"
            onClick={handleSavedMemberSignIn}
            state={buttonState}
            idleLabel={`Yes, sign in as ${savedFirstName}`}
            loadingLabel="Signing you in..."
            successLabel="Welcome back!"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setEmail(savedMember.email);
                setUseAnotherAccount(true);
                deviceLoginMutation.reset();
              }}
              className="font-semibold text-[var(--accent-saffron-text)] hover:underline"
            >
              Use password or another account
            </button>
            <button
              type="button"
              onClick={handleForgetSavedMember}
              disabled={forgetDeviceMutation.isPending}
              className="font-medium text-[var(--text-muted)] hover:text-[var(--accent-coral-text)] hover:underline disabled:opacity-50"
            >
              {forgetDeviceMutation.isPending ? "Removing..." : "Remove saved details"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {savedMember && useAnotherAccount && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 text-xs">
              <span className="text-[var(--text-muted)]">
                Saved details available for{" "}
                <strong className="text-[var(--text-primary)]">{savedFirstName}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setUseAnotherAccount(false);
                  loginMutation.reset();
                }}
                className="shrink-0 font-semibold text-[var(--accent-saffron-text)] hover:underline"
              >
                Use saved details
              </button>
            </div>
          )}

          {deviceRemovedMessage && !loginMutation.error && (
            <div
              role="status"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]"
            >
              {deviceRemovedMessage}
            </div>
          )}

          {routeState?.verifiedMessage && !loginMutation.error && (
            <div
              role="status"
              className="rounded-xl border border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-mint-text)]"
            >
              ✓ {routeState.verifiedMessage}
            </div>
          )}
          <ErrorMessage
            key={shakeNonce}
            error={mapFriendlyAuthError(loginMutation.error)}
            className={loginMutation.error ? "animate-field-shake" : ""}
          />

          <FloatingLabelInput
            ref={emailRef}
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (loginMutation.error) loginMutation.reset();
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

          <PasswordField
            inputRef={passwordRef}
            label="Password"
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (loginMutation.error) loginMutation.reset();
            }}
            error={passwordError}
            isValid={isPasswordValid}
            shake={shakeNonce > 0}
            autoComplete="current-password"
            onFocusChange={setPasswordFocused}
            onVisibilityChange={setPasswordVisible}
            onBlurValidate={() => setTouched((prev) => ({ ...prev, password: true }))}
          />

          <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-[var(--text-primary)] select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-saffron)]"
              />
              <span>
                <span className="block font-semibold">Keep me signed in on this device</span>
                <span className="mt-0.5 block text-[11px] font-normal text-[var(--text-muted)]">
                  Stay signed in for up to 90 days and save your member details for 1-click sign-in next time.
                </span>
              </span>
            </label>

            {!rememberMe && (
              <label className="ml-6 flex cursor-pointer items-center gap-2 text-[11px] text-[var(--text-muted)] select-none">
                <input
                  type="checkbox"
                  checked={saveDetailsOnly}
                  onChange={(e) => setSaveDetailsOnly(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-[var(--accent-saffron)]"
                />
                <span>Still save my member details on this device for 1-click sign-in later</span>
              </label>
            )}
          </div>

          <div className="pt-1">
            <PrimaryButton3D
              type="submit"
              state={buttonState}
              idleLabel="Sign in"
              loadingLabel="Signing in..."
              successLabel="Welcome back!"
            />
          </div>
        </form>
      )}
    </AuthLayout>
  );
}

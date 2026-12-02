import { useRef, useState } from "react";
import type { FormEvent } from "react";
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
  validateEmail,
  validateRegisterPassword,
  waitForWelcomeTransition,
} from "./authValidation";
import { useRegisterMutation } from "./useAuth";

export function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean }>({});
  const [submitted, setSubmitted] = useState(false);
  const [shakeNonce, setShakeNonce] = useState(0);

  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [welcomeActive, setWelcomeActive] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const registerMutation = useRegisterMutation({
    onBeforeCommit: async () => {
      setWelcomeActive(true);
      await waitForWelcomeTransition(480);
    },
  });

  const emailError = touched.email || submitted ? validateEmail(email) : undefined;
  const passwordError =
    touched.password || submitted ? validateRegisterPassword(password) : undefined;

  const isEmailValid = !validateEmail(email) && email.trim().length > 0;
  const isPasswordValid = !validateRegisterPassword(password);

  const hasVisibleError = Boolean(emailError || passwordError || registerMutation.error);
  const mascotMood = deriveAuthMascotMood({
    success: welcomeActive,
    hasError: hasVisibleError,
    passwordFocused,
    passwordVisible,
    emailFocused,
  });

  const buttonState: PrimaryButtonState = welcomeActive
    ? "success"
    : registerMutation.isPending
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
    const nextPasswordErr = validateRegisterPassword(password);

    if (nextEmailErr || nextPasswordErr) {
      setShakeNonce((n) => n + 1);
      if (nextEmailErr) {
        emailRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    registerMutation.mutate({
      email: email.trim(),
      password,
      name: name.trim(),
    });
  }

  return (
    <AuthLayout
      mode="register"
      title="Create your account"
      subtitle="Start building everyday fluency with active recall."
      mascotMood={mascotMood}
      gazeX={emailGazeX}
      gazeY={emailFocused ? 0.35 : 0}
      welcomeActive={welcomeActive}
      footer={
        <p className="text-center text-xs text-[var(--text-muted)]">
          Free local practice · Back up or export progress anytime
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <ErrorMessage
          key={shakeNonce}
          error={mapFriendlyAuthError(registerMutation.error)}
          className={registerMutation.error ? "animate-field-shake" : ""}
        />

        <FloatingLabelInput
          label="Name (optional)"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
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
            if (registerMutation.error) registerMutation.reset();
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

        <div className="space-y-2">
          <PasswordField
            inputRef={passwordRef}
            label="Password"
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (registerMutation.error) registerMutation.reset();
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

        <div className="pt-1">
          <PrimaryButton3D
            type="submit"
            state={buttonState}
            idleLabel="Create account"
            loadingLabel="Creating account..."
            successLabel="Account ready!"
          />
        </div>
      </form>
    </AuthLayout>
  );
}

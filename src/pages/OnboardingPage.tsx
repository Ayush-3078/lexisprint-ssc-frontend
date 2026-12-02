import { useState } from "react";
import { useNavigate } from "react-router";
import type { TargetExam } from "../api/types";
import { AuthLayout } from "../components/AuthLayout";
import { FloatingLabelInput } from "../components/FloatingLabelInput";
import {
  PrimaryButton3D,
  type PrimaryButtonState,
} from "../components/PrimaryButton3D";
import { useAuth, useUpdatePreferencesMutation } from "../features/auth/useAuth";
import { waitForWelcomeTransition } from "../features/auth/authValidation";
import {
  DAILY_XP_PRESETS,
  resolveDisplayName,
  setStoredDisplayName,
} from "../features/practice/trackMeta";

const FOCUS_OPTIONS: Array<{
  value: TargetExam;
  title: string;
  description: string;
}> = [
  {
    value: "tier1",
    title: "Synonyms & Everyday Fluency",
    description: "Core words, plain-English meanings, and smooth daily usage.",
  },
  {
    value: "tier2",
    title: "Nuance & Confusing Opposites",
    description: "Sharper antonyms, one-word precision, and trickier idioms.",
  },
  {
    value: "both",
    title: "All-Round Word Mastery",
    description: "Balanced mix of synonyms, antonyms, idioms, and one-word phrases.",
  },
];

export function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const updatePrefs = useUpdatePreferencesMutation({
    onBeforeCommit: async () => {
      setWelcomeActive(true);
      await waitForWelcomeTransition(380);
    },
  });

  const [displayName, setDisplayName] = useState(
    () => resolveDisplayName(user?.id, user?.display_name ?? user?.name ?? ""),
  );
  const [targetExam, setTargetExam] = useState<TargetExam>(
    user?.preferences.target_exam ?? "both",
  );
  const [dailyGoalXp, setDailyGoalXp] = useState<number>(
    user?.preferences.daily_goal_xp ?? 50,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [welcomeActive, setWelcomeActive] = useState(false);

  function handleContinue() {
    setErrorMessage(null);
    if (displayName.trim()) {
      setStoredDisplayName(user?.id, displayName.trim());
    }
    updatePrefs.mutate(
      {
        target_exam: targetExam,
        daily_goal_xp: dailyGoalXp,
        onboarding_completed: true,
      },
      {
        onSuccess: () => {
          navigate("/dashboard", { replace: true });
        },
        onError: (err) => {
          setWelcomeActive(false);
          setErrorMessage(
            err instanceof Error ? err.message : "Could not save onboarding choices.",
          );
        },
      },
    );
  }

  const buttonState: PrimaryButtonState = welcomeActive
    ? "success"
    : updatePrefs.isPending
      ? "loading"
      : "idle";

  return (
    <AuthLayout
      mode="onboarding"
      title="Personalise your daily habit"
      subtitle="Set your name, learning focus, and daily XP habit. Adjust anytime in Settings."
      mascotMood={errorMessage ? "oops" : "happy"}
      mascotLabel="Spark welcomes you to LexiSprint"
      welcomeActive={welcomeActive}
      onThemeChange={(nextDark) => updatePrefs.mutate({ dark_mode: nextDark })}
    >
      <div className="space-y-5">
        <FloatingLabelInput
          label="What should Spark call you?"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={60}
          hint="Shown in your daily greeting on Home."
        />

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-semibold text-[var(--text-primary)]">
            What would you like to focus on?
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {FOCUS_OPTIONS.map((opt) => {
              const selected = targetExam === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition-colors ${
                    selected
                      ? "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="target_exam"
                    value={opt.value}
                    checked={selected}
                    onChange={() => setTargetExam(opt.value)}
                    className="sr-only"
                  />
                  <span className="block text-sm font-bold text-[var(--text-primary)]">
                    {opt.title}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--text-muted)]">
                    {opt.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-semibold text-[var(--text-primary)]">
            Daily XP Goal
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DAILY_XP_PRESETS.map((preset) => {
              const selected = dailyGoalXp === preset.xp;
              return (
                <label
                  key={preset.xp}
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition-colors ${
                    selected
                      ? "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="daily_goal_xp"
                    value={preset.xp}
                    checked={selected}
                    onChange={() => setDailyGoalXp(preset.xp)}
                    className="sr-only"
                  />
                  <span>
                    <span className="block text-sm font-bold text-[var(--text-primary)]">
                      {preset.label}
                    </span>
                    <span className="block text-xs text-[var(--text-muted)]">
                      {preset.hint}
                    </span>
                  </span>
                  <span className="rounded-full bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs font-bold text-[var(--accent-saffron-text)]">
                    {preset.xp} XP
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] px-4 py-3 text-sm text-[var(--accent-coral-text)]"
          >
            {errorMessage}
          </div>
        )}

        <PrimaryButton3D
          state={buttonState}
          onClick={handleContinue}
          idleLabel="Start my LexiSprint"
          loadingLabel="Setting up your arena..."
          successLabel="Let's go!"
        />
      </div>
    </AuthLayout>
  );
}

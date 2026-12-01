import { useState } from "react";
import { useNavigate } from "react-router";
import type { TargetExam } from "../api/types";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Input } from "../components/Input";
import { SparkMascot } from "../components/SparkMascot";
import { useAuth, useUpdatePreferencesMutation } from "../features/auth/useAuth";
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
  const updatePrefs = useUpdatePreferencesMutation();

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
          setErrorMessage(
            err instanceof Error ? err.message : "Could not save onboarding choices.",
          );
        },
      },
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center gap-4">
          <SparkMascot mood="happy" size={64} label="Spark welcomes you to LexiSprint" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Quick setup
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Personalise your daily habit
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Set your name, learning focus, and daily XP habit. You can adjust anytime in Settings.
            </p>
          </div>
        </div>

        <Card className="space-y-6 p-6 sm:p-8">
          <Input
            label="What should Spark call you?"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Aarav"
            maxLength={60}
            hint="Shown in your daily greeting on Home."
          />

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-[var(--text-primary)]">
              What would you like to focus on?
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {FOCUS_OPTIONS.map((opt) => {
                const selected = targetExam === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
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
            <div className="grid gap-3 sm:grid-cols-2">
              {DAILY_XP_PRESETS.map((preset) => {
                const selected = dailyGoalXp === preset.xp;
                return (
                  <label
                    key={preset.xp}
                    className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition-colors ${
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

          <div className="flex justify-end">
            <Button
              variant="primary"
              size="lg"
              onClick={handleContinue}
              isLoading={updatePrefs.isPending}
              className="w-full sm:w-auto"
            >
              Start my LexiSprint
            </Button>
          </div>
        </Card>
      </div>
    </main>
  );
}

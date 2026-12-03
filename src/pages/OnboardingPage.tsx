import { useState } from "react";
import { useNavigate } from "react-router";
import type { CurrentLevel, LearningReason, PracticeTrack } from "../api/types";
import { Card } from "../components/Card";
import { Input } from "../components/Input";
import {
  PrimaryButton3D,
  type PrimaryButtonState,
} from "../components/PrimaryButton3D";
import { SparkMascot } from "../components/SparkMascot";
import { ThemeToggle } from "../components/ThemeToggle";
import { waitForWelcomeTransition } from "../features/auth/authValidation";
import {
  useAuth,
  useUpdatePreferencesMutation,
  useUpdateProfileMutation,
} from "../features/auth/useAuth";
import {
  DAILY_XP_PRESETS,
  resolveDisplayName,
  setStoredDisplayName,
} from "../features/practice/trackMeta";
import {
  CURRENT_LEVEL_OPTIONS,
  FOCUS_TRACK_OPTIONS,
  LEARNING_REASON_OPTIONS,
  deriveTargetExamFromFocus,
} from "../features/profile/profileMeta";
import { applyDarkClass, getInitialDarkPreference } from "../lib/theme";

export function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const updateProfile = useUpdateProfileMutation();
  const updatePrefs = useUpdatePreferencesMutation({
    onBeforeCommit: async () => {
      setWelcomeActive(true);
      await waitForWelcomeTransition(380);
    },
  });

  const [isDark, setIsDark] = useState<boolean>(() => getInitialDarkPreference());
  const [displayName, setDisplayName] = useState(
    () => resolveDisplayName(user?.id, user?.display_name ?? user?.name ?? ""),
  );
  const [learningReason, setLearningReason] = useState<LearningReason>(
    user?.profile?.learning_reason ?? "ssc_cgl",
  );
  const [currentLevel, setCurrentLevel] = useState<CurrentLevel>(
    user?.profile?.current_level ?? "beginner",
  );
  const [focusTracks, setFocusTracks] = useState<PracticeTrack[]>(
    user?.profile?.focus_tracks?.length
      ? user.profile.focus_tracks
      : ["synonyms", "antonyms", "ows", "idioms"],
  );
  const [knownTopicsNote, setKnownTopicsNote] = useState(
    user?.profile?.known_topics_note ?? "",
  );
  const [learningGoalsNote, setLearningGoalsNote] = useState(
    user?.profile?.learning_goals_note ?? "",
  );
  const [dailyGoalXp, setDailyGoalXp] = useState<number>(
    user?.preferences.daily_goal_xp ?? 50,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [welcomeActive, setWelcomeActive] = useState(false);

  function handleToggleTheme(nextDark: boolean) {
    applyDarkClass(nextDark);
    setIsDark(nextDark);
    updatePrefs.mutate({ dark_mode: nextDark });
  }

  function toggleFocusTrack(track: PracticeTrack) {
    setFocusTracks((prev) => {
      if (prev.includes(track)) {
        return prev.length > 1 ? prev.filter((item) => item !== track) : prev;
      }
      return [...prev, track];
    });
  }

  async function handleContinue() {
    setErrorMessage(null);
    const trimmedName = displayName.trim();
    if (trimmedName) {
      setStoredDisplayName(user?.id, trimmedName);
    }

    try {
      await updateProfile.mutateAsync({
        display_name: trimmedName || undefined,
        learning_reason: learningReason,
        current_level: currentLevel,
        focus_tracks: focusTracks,
        known_topics_note: knownTopicsNote.trim(),
        learning_goals_note: learningGoalsNote.trim(),
      });

      await updatePrefs.mutateAsync({
        target_exam: deriveTargetExamFromFocus(focusTracks),
        daily_goal_xp: dailyGoalXp,
        onboarding_completed: true,
      });

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setWelcomeActive(false);
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save your learning profile.",
      );
    }
  }

  const isSaving = updateProfile.isPending || updatePrefs.isPending;
  const buttonState: PrimaryButtonState = welcomeActive
    ? "success"
    : isSaving
      ? "loading"
      : "idle";

  return (
    <div className="auth-theme-fade min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Clean single-app top bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-saffron)] text-sm font-black text-[var(--text-on-saffron)] shadow-xs"
            >
              ⚡
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
              LexiSprint
            </span>
            <span className="hidden rounded-full bg-[var(--accent-saffron-soft)] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent-saffron-text)] sm:inline-flex">
              Quick Setup
            </span>
          </div>

          <ThemeToggle isDark={isDark} onToggle={handleToggleTheme} />
        </div>
      </header>

      {/* Unified centered Onboarding questionnaire */}
      <main className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-10">
        <Card className="space-y-6 p-6 sm:p-8">
          {/* Mascot & Intro */}
          <div className="flex flex-col items-center text-center">
            <SparkMascot
              mood={errorMessage ? "oops" : "happy"}
              size={66}
              label="Spark welcomes you to LexiSprint"
            />
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Personalise your daily habit
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-[var(--text-muted)]">
              Tell us what you already know and what you want to master—LexiSprint weights your Daily Mix and study queue around your selections.
            </p>
          </div>

          {/* Display name */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4 sm:p-5">
            <Input
              label="What should Spark call you?"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              placeholder="e.g., Rohit"
              hint="Shown in your daily greeting on Home and saved to your profile."
            />
          </div>

          {/* 1. Why are you learning? */}
          <fieldset className="space-y-3">
            <legend className="text-sm font-bold text-[var(--text-primary)]">
              1. Why are you improving your vocabulary?
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {LEARNING_REASON_OPTIONS.map((opt) => {
                const selected = learningReason === opt.value;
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
                      name="learning_reason"
                      value={opt.value}
                      checked={selected}
                      onChange={() => setLearningReason(opt.value)}
                      className="sr-only"
                    />
                    <span className="block text-sm font-bold text-[var(--text-primary)]">
                      {opt.label}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-[var(--text-muted)]">
                      {opt.description}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* 2. Current level */}
          <fieldset className="space-y-3">
            <legend className="text-sm font-bold text-[var(--text-primary)]">
              2. Where is your vocabulary right now?
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {CURRENT_LEVEL_OPTIONS.map((opt) => {
                const selected = currentLevel === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`cursor-pointer rounded-2xl border p-3.5 transition-colors ${
                      selected
                        ? "border-[var(--accent-violet)] bg-[var(--accent-violet-soft)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="current_level"
                      value={opt.value}
                      checked={selected}
                      onChange={() => setCurrentLevel(opt.value)}
                      className="sr-only"
                    />
                    <span className="block text-sm font-bold text-[var(--text-primary)]">
                      {opt.label}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-[var(--text-muted)]">
                      {opt.description}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* 3. Focus tracks (3x extra weight) */}
          <fieldset className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <legend className="text-sm font-bold text-[var(--text-primary)]">
                3. What do you need extra focus on?
              </legend>
              <span className="rounded-full bg-[var(--accent-saffron-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-saffron-text)]">
                Selected areas get 3x weight in Daily Mix
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {FOCUS_TRACK_OPTIONS.map((opt) => {
                const selected = focusTracks.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                      selected
                        ? "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleFocusTrack(opt.value)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[var(--accent-saffron)]"
                    />
                    <span>
                      <span className="block text-sm font-bold text-[var(--text-primary)]">
                        {opt.icon} {opt.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-[var(--text-muted)]">
                        {opt.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* 4. What you already know & want to learn (clearly separated, aligned inputs) */}
          <div className="grid gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4 sm:grid-cols-2 sm:p-5">
            <Input
              label="What you already know (optional)"
              value={knownTopicsNote}
              onChange={(e) => setKnownTopicsNote(e.target.value)}
              maxLength={350}
              placeholder="e.g., Basic verbs, common idioms"
              hint="Topics or word types you feel confident in."
            />
            <Input
              label="What you want to master (optional)"
              value={learningGoalsNote}
              onChange={(e) => setLearningGoalsNote(e.target.value)}
              maxLength={350}
              placeholder="e.g., Formal synonyms, interview phrases"
              hint="Specific goals saved directly to your profile."
            />
          </div>

          {/* 5. Daily XP Goal */}
          <fieldset className="space-y-3">
            <legend className="text-sm font-bold text-[var(--text-primary)]">
              4. Daily XP Goal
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

          <div className="pt-2">
            <PrimaryButton3D
              state={buttonState}
              onClick={() => void handleContinue()}
              idleLabel="Start my LexiSprint"
              loadingLabel="Setting up your arena..."
              successLabel="Let's go!"
            />
          </div>
        </Card>
      </main>
    </div>
  );
}

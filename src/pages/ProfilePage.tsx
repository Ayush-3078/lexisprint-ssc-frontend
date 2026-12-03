import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { fetchPracticeHome } from "../api/endpoints";
import type { CurrentLevel, LearningReason, PracticeTrack } from "../api/types";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorMessage } from "../components/ErrorMessage";
import { Input } from "../components/Input";
import { SparkMascot } from "../components/SparkMascot";
import { useAuth, useUpdateProfileMutation } from "../features/auth/useAuth";
import {
  displayLevel,
  resolveDisplayName,
  setStoredDisplayName,
} from "../features/practice/trackMeta";
import {
  CURRENT_LEVEL_OPTIONS,
  FOCUS_TRACK_OPTIONS,
  LEARNING_REASON_OPTIONS,
} from "../features/profile/profileMeta";

export function ProfilePage() {
  const { user, streak } = useAuth();
  const updateProfile = useUpdateProfileMutation();

  const homeQuery = useQuery({
    queryKey: ["practice", "home"],
    queryFn: fetchPracticeHome,
  });

  const home = homeQuery.data;
  const resolvedName = resolveDisplayName(
    user?.id,
    home?.display_name ?? user?.display_name ?? user?.name,
  );

  const [displayName, setDisplayName] = useState(resolvedName);
  const [firstName, setFirstName] = useState(
    user?.first_name ?? (user?.name ? user.name.split(" ")[0] : ""),
  );
  const [lastName, setLastName] = useState(
    user?.last_name ??
      (user?.name && user.name.includes(" ")
        ? user.name.split(" ").slice(1).join(" ")
        : ""),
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
  const [weeklyStudyDays, setWeeklyStudyDays] = useState<string>(
    String(user?.profile?.weekly_study_days ?? 5),
  );
  const [dailyMinutesGoal, setDailyMinutesGoal] = useState<string>(
    String(user?.profile?.daily_minutes_goal ?? 15),
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setDisplayName(resolveDisplayName(user.id, user.display_name || user.name));
    setFirstName(
      user.first_name ?? (user.name ? user.name.split(" ")[0] : ""),
    );
    setLastName(
      user.last_name ??
        (user.name && user.name.includes(" ")
          ? user.name.split(" ").slice(1).join(" ")
          : ""),
    );
    if (user.profile) {
      setLearningReason(user.profile.learning_reason);
      setCurrentLevel(user.profile.current_level);
      setFocusTracks(
        user.profile.focus_tracks?.length
          ? user.profile.focus_tracks
          : ["synonyms", "antonyms", "ows", "idioms"],
      );
      setKnownTopicsNote(user.profile.known_topics_note ?? "");
      setLearningGoalsNote(user.profile.learning_goals_note ?? "");
      setWeeklyStudyDays(String(user.profile.weekly_study_days ?? 5));
      setDailyMinutesGoal(String(user.profile.daily_minutes_goal ?? 15));
    }
  }, [user]);

  function toggleFocusTrack(track: PracticeTrack) {
    setFocusTracks((prev) => {
      if (prev.includes(track)) {
        return prev.length > 1 ? prev.filter((item) => item !== track) : prev;
      }
      return [...prev, track];
    });
  }

  function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    setValidationError(null);

    const days = Number(weeklyStudyDays);
    if (!Number.isInteger(days) || days < 1 || days > 7) {
      setValidationError("Weekly study days must be between 1 and 7.");
      return;
    }

    const minutes = Number(dailyMinutesGoal);
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 120) {
      setValidationError("Daily study minutes goal must be between 5 and 120.");
      return;
    }

    if (displayName.trim()) {
      setStoredDisplayName(user?.id, displayName.trim());
    }

    updateProfile.mutate(
      {
        display_name: displayName.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        name: `${firstName.trim()} ${lastName.trim()}`.trim() || displayName.trim(),
        learning_reason: learningReason,
        current_level: currentLevel,
        focus_tracks: focusTracks,
        known_topics_note: knownTopicsNote.trim(),
        learning_goals_note: learningGoalsNote.trim(),
        weekly_study_days: days,
        daily_minutes_goal: minutes,
      },
      {
        onSuccess: () => {
          setSavedMsg(
            "Learner profile saved. Your Daily Mix and FSRS study queue now reflect these priorities.",
          );
        },
      },
    );
  }

  const joinedLabel = user?.date_joined
    ? new Date(user.date_joined).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Recently";

  const overall = home?.overall_progress;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
        {/* Top Identity & Sub-nav Header */}
        <section className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <SparkMascot mood="idle" size={62} label="Your LexiSprint learner profile" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
                  Learner Profile
                </p>
                {user?.email_verified ? (
                  <span className="rounded-full bg-[var(--accent-mint-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-mint-text)]">
                    ✓ Email Verified
                  </span>
                ) : (
                  <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                    Local Account
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {resolvedName}
              </h1>
              <p className="text-sm text-[var(--text-muted)]">
                {user?.email} · Member since {joinedLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/progress"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-violet)]"
            >
              Stats &amp; Mastery →
            </Link>
            <Link
              to="/analytics"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-mint)]"
            >
              Analytics →
            </Link>
            <Link
              to="/settings"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
            >
              Study Settings &amp; Backup →
            </Link>
          </div>
        </section>

        {/* Live Snapshot Strip */}
        <section className="grid gap-4 sm:grid-cols-4">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
              Level
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {home ? `Level ${displayLevel(home.level.level)}` : "Level 1"}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {home?.xp_total ?? user?.xp_total ?? 0} total XP
            </p>
          </Card>

          <Card>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-coral-text)]">
              Streak
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {home?.streak.current ?? streak?.current ?? 0} days
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Longest: {home?.streak.longest ?? streak?.longest ?? 0} days
            </p>
          </Card>

          <Card>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-mint-text)]">
              Mastered
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {overall ? `${overall.mastered_items} / ${overall.total_items}` : "—"}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {overall
                ? `${overall.completion_pct}% done · ${overall.remaining_to_master} left`
                : "Loading vocabulary progress"}
            </p>
          </Card>

          <Card>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Priority Focus
            </p>
            <p className="mt-1 text-base font-bold text-[var(--text-primary)]">
              {focusTracks.length} track{focusTracks.length === 1 ? "" : "s"} active
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              3x priority in Daily Mix &amp; FSRS
            </p>
          </Card>
        </section>

        {/* Editable Learner Profile ("What I Know & What I Want") */}
        <Card>
          <form onSubmit={handleSaveProfile} noValidate className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                What I Know &amp; What I Want to Learn
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Your background, motivation, and priority categories guide how LexiSprint weights Daily Mix and new study cards.
              </p>
            </div>

            <ErrorMessage error={updateProfile.error} />
            {validationError && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] px-4 py-3 text-sm text-[var(--accent-coral-text)]"
              >
                {validationError}
              </div>
            )}
            {savedMsg && (
              <div
                role="status"
                className="rounded-xl border border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] px-4 py-3 text-sm font-medium text-[var(--accent-mint-text)]"
              >
                ✓ {savedMsg}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="First name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                maxLength={75}
              />
              <Input
                label="Surname"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                maxLength={75}
              />
              <Input
                label="Display name (Greeting)"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={60}
              />
            </div>

            <fieldset className="space-y-2.5">
              <legend className="text-sm font-semibold text-[var(--text-primary)]">
                Why are you learning?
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
                        name="profile_learning_reason"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setLearningReason(opt.value)}
                        className="sr-only"
                      />
                      <span className="block text-sm font-bold text-[var(--text-primary)]">
                        {opt.label}
                      </span>
                      <span className="mt-1 block text-xs text-[var(--text-muted)]">
                        {opt.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2.5">
              <legend className="text-sm font-semibold text-[var(--text-primary)]">
                Current vocabulary level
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
                        name="profile_current_level"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setCurrentLevel(opt.value)}
                        className="sr-only"
                      />
                      <span className="block text-sm font-bold text-[var(--text-primary)]">
                        {opt.label}
                      </span>
                      <span className="mt-1 block text-xs text-[var(--text-muted)]">
                        {opt.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <legend className="text-sm font-semibold text-[var(--text-primary)]">
                  Focus areas (extra load &amp; queue priority)
                </legend>
                <span className="text-xs font-medium text-[var(--accent-saffron-text)]">
                  Pick 1–4 tracks for 3x Daily Mix focus
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {FOCUS_TRACK_OPTIONS.map((opt) => {
                  const selected = focusTracks.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-start justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                        selected
                          ? "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
                      }`}
                    >
                      <span className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleFocusTrack(opt.value)}
                          className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-saffron)]"
                        />
                        <span>
                          <span className="block text-sm font-bold text-[var(--text-primary)]">
                            {opt.icon} {opt.label}
                          </span>
                          <span className="block text-xs text-[var(--text-muted)]">
                            {opt.description}
                          </span>
                        </span>
                      </span>
                      {selected && (
                        <span className="shrink-0 rounded-full bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-saffron-text)]">
                          3x Focus
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-known-topics"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  What I already know comfortably
                </label>
                <textarea
                  id="profile-known-topics"
                  rows={3}
                  maxLength={400}
                  value={knownTopicsNote}
                  onChange={(e) => setKnownTopicsNote(e.target.value)}
                  placeholder="Topics, roots, or everyday words you already feel strong in..."
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-saffron)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-saffron)]/30"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-learning-goals"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  What I want to improve &amp; achieve
                </label>
                <textarea
                  id="profile-learning-goals"
                  rows={3}
                  maxLength={400}
                  value={learningGoalsNote}
                  onChange={(e) => setLearningGoalsNote(e.target.value)}
                  placeholder="Target score, speaking confidence, interview fluency, tricky idioms..."
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-saffron)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-saffron)]/30"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Target study days per week (1–7)"
                type="number"
                min={1}
                max={7}
                value={weeklyStudyDays}
                onChange={(e) => setWeeklyStudyDays(e.target.value)}
              />
              <Input
                label="Daily study minutes goal (5–120)"
                type="number"
                min={5}
                max={120}
                value={dailyMinutesGoal}
                onChange={(e) => setDailyMinutesGoal(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Button type="submit" isLoading={updateProfile.isPending}>
                Save Profile
              </Button>
              <Link
                to="/settings"
                className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline"
              >
                Need FSRS retention limits or JSON backup? Open Settings →
              </Link>
            </div>
          </form>
        </Card>
      </main>
    </div>
  );
}

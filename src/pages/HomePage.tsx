import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import {
  fetchPracticeHome,
  fetchStudySummary,
  toggleStudyBookmark,
} from "../api/endpoints";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { HomeSkeleton } from "../components/Skeleton";
import { SparkMascot } from "../components/SparkMascot";
import { useAuth, useDeviceRememberMutation } from "../features/auth/useAuth";
import { HomeWordLookup } from "../features/lookup/HomeWordLookup";
import {
  TRACK_META,
  displayLevel,
  getGreeting,
  resolveDisplayName,
  resolveIconEmoji,
  trackFromItemType,
} from "../features/practice/trackMeta";
import {
  getCurrentLevelLabel,
  getLearningReasonLabel,
} from "../features/profile/profileMeta";

function ProgressRing({
  value,
  max,
  size = 86,
  stroke = 8,
  color = "var(--accent-saffron)",
  label,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  color?: string;
  label: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const offset = circumference * (1 - ratio);

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      <span className="absolute font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
        {Math.round(ratio * 100)}%
      </span>
    </div>
  );
}

export function HomePage() {
  const { user, deviceSession } = useAuth();
  const queryClient = useQueryClient();
  const [wotdBookmarked, setWotdBookmarked] = useState(false);
  const [stayPromptDismissed, setStayPromptDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem("lexisprint_stay_signed_in_dismissed") === "1";
    } catch {
      return false;
    }
  });
  const [staySavedToast, setStaySavedToast] = useState<string | null>(null);
  const deviceRememberMutation = useDeviceRememberMutation();

  const homeQuery = useQuery({
    queryKey: ["practice", "home"],
    queryFn: fetchPracticeHome,
  });

  const studySummaryQuery = useQuery({
    queryKey: ["study", "summary"],
    queryFn: fetchStudySummary,
  });

  const bookmarkMutation = useMutation({
    mutationFn: (itemId: number) => toggleStudyBookmark(itemId),
    onSuccess: (res) => {
      setWotdBookmarked(res.is_bookmarked);
      void queryClient.invalidateQueries({ queryKey: ["vocab"] });
    },
  });

  const home = homeQuery.data;
  const summary = studySummaryQuery.data;
  const greeting = getGreeting();
  const displayName = resolveDisplayName(user?.id, home?.display_name ?? user?.display_name);

  const suggestedTrackMeta = home
    ? TRACK_META[home.suggested_next_track] ?? TRACK_META.synonyms
    : TRACK_META.synonyms;
  const suggestedTrackSummary = home?.tracks.find(
    (t) => t.track === home.suggested_next_track,
  );
  const firstPlayableTrack = home?.tracks.find((t) => t.can_start);
  const continueHref =
    suggestedTrackSummary?.can_start
      ? `/practice/${suggestedTrackSummary.track}`
      : firstPlayableTrack
        ? `/practice/${firstPlayableTrack.track}`
        : "/practice";
  const continueLabel =
    suggestedTrackSummary?.can_start
      ? `Continue: ${suggestedTrackMeta.label}`
      : firstPlayableTrack
        ? `Continue: ${TRACK_META[firstPlayableTrack.track].label}`
        : "Explore Practice Arena";

  const sparkMood = home
    ? home.goal_reached
      ? "happy"
      : home.today_xp === 0
        ? "sleepy"
        : "idle"
    : "idle";

  const dueCount = summary ? summary.due_count + summary.new_remaining_today : 0;
  const maxWeekXp = home
    ? Math.max(home.daily_goal_xp || 50, ...home.week_activity.map((d) => d.xp), 10)
    : 50;

  const fallbackTotal = home
    ? home.tracks.reduce((acc, t) => acc + t.total_items, 0)
    : 0;
  const fallbackMastered = home
    ? home.tracks.reduce((acc, t) => acc + t.mastered_items, 0)
    : 0;
  const fallbackSeen = home
    ? home.tracks.reduce((acc, t) => acc + t.seen_items, 0)
    : 0;
  const overallProgress = home?.overall_progress ?? {
    total_items: fallbackTotal,
    seen_items: fallbackSeen,
    mastered_items: fallbackMastered,
    remaining_to_master: Math.max(0, fallbackTotal - fallbackMastered),
    unseen_items: Math.max(0, fallbackTotal - fallbackSeen),
    completion_pct:
      fallbackTotal > 0 ? Math.round((fallbackMastered / fallbackTotal) * 1000) / 10 : 0,
  };
  const focusTracks =
    home?.focus_tracks ?? user?.profile?.focus_tracks ?? [];
  const activeFocusSet = new Set(focusTracks);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-8">
        {homeQuery.isLoading && <HomeSkeleton />}

        {homeQuery.isError && (
          <Card className="border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] p-6">
            <h1 className="font-display text-xl font-bold text-[var(--accent-coral-text)]">
              Could not load your home hub
            </h1>
            <p className="mt-1 text-sm text-[var(--text-primary)]">
              Check that the backend is running, then try again.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => void homeQuery.refetch()}
            >
              Retry
            </Button>
          </Card>
        )}

        {home && (
          <>
            {/* Top Greeting + Level + XP Bar */}
            <section className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <SparkMascot
                  mood={sparkMood}
                  size={60}
                  label={
                    home.goal_reached
                      ? "Spark celebrating your completed daily goal"
                      : "Spark your vocabulary coach"
                  }
                />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
                    {home.goal_reached
                      ? "Daily goal nailed!"
                      : home.today_xp > 0
                        ? "Momentum building"
                        : "Ready when you are"}
                  </p>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                    {greeting}, {displayName}
                  </h1>
                  {(home.learning_reason || home.current_level) && (
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>{getLearningReasonLabel(home.learning_reason ?? user?.profile?.learning_reason)}</span>
                      <span>•</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {getCurrentLevelLabel(home.current_level ?? user?.profile?.current_level)}
                      </span>
                      <span>•</span>
                      <Link
                        to="/profile"
                        className="font-semibold text-[var(--accent-saffron-text)] hover:underline"
                      >
                        Edit profile
                      </Link>
                    </p>
                  )}
                </div>
              </div>

              <div className="min-w-[230px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-violet-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--accent-violet-text)]">
                    Level {displayLevel(home.level.level)}
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                    {home.level.xp_into_level} / {home.level.xp_for_next_level} XP
                  </span>
                </div>
                <div
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
                  role="progressbar"
                  aria-label="Level XP progress"
                  aria-valuenow={home.level.xp_into_level}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(home.level.xp_for_next_level, 1)}
                >
                  <div
                    className="h-full rounded-full bg-[var(--accent-violet)] transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (home.level.xp_into_level /
                            Math.max(home.level.xp_for_next_level, 1)) *
                            100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  {home.level.xp_to_next_level} XP to Level {displayLevel(home.level.level) + 1}
                </p>
              </div>
            </section>

            {staySavedToast && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] px-4 py-3 text-xs font-semibold text-[var(--accent-mint-text)]"
              >
                <span>✓ {staySavedToast}</span>
                <button
                  type="button"
                  onClick={() => setStaySavedToast(null)}
                  className="text-[var(--text-muted)] hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {deviceSession && !deviceSession.is_device_remembered && !stayPromptDismissed && (
              <section
                aria-label="Keep signed in prompt"
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--accent-saffron)]/40 bg-[var(--accent-saffron-soft)] px-5 py-4"
              >
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Want to stay signed in on this device?
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Your current session on{" "}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {deviceSession.device_label}
                    </span>{" "}
                    will end when you close the browser. Save your details to stay signed in for up to 90 days.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    isLoading={deviceRememberMutation.isPending}
                    onClick={() => {
                      deviceRememberMutation.mutate(
                        { keep_signed_in: true, save_member_details: true },
                        {
                          onSuccess: () => {
                            try {
                              window.sessionStorage.setItem(
                                "lexisprint_stay_signed_in_dismissed",
                                "1",
                              );
                            } catch {
                              // ignore storage errors
                            }
                            setStayPromptDismissed(true);
                            setStaySavedToast(
                              "Saved! You'll stay signed in on this device without needing to log in again.",
                            );
                          },
                        },
                      );
                    }}
                  >
                    Yes, keep me signed in
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={deviceRememberMutation.isPending}
                    onClick={() => {
                      deviceRememberMutation.mutate(
                        { keep_signed_in: false, save_member_details: true },
                        {
                          onSuccess: () => {
                            try {
                              window.sessionStorage.setItem(
                                "lexisprint_stay_signed_in_dismissed",
                                "1",
                              );
                            } catch {
                              // ignore storage errors
                            }
                            setStayPromptDismissed(true);
                            setStaySavedToast(
                              "Your member details are saved for 1-click sign-in next time.",
                            );
                          },
                        },
                      );
                    }}
                  >
                    Save details for quick sign-in
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      try {
                        window.sessionStorage.setItem(
                          "lexisprint_stay_signed_in_dismissed",
                          "1",
                        );
                      } catch {
                        // ignore storage errors
                      }
                      setStayPromptDismissed(true);
                    }}
                  >
                    No thanks
                  </Button>
                </div>
              </section>
            )}

            {/* Hero Quick Word Lookup */}
            <HomeWordLookup />

            {/* Hero Today Card */}
            <section
              aria-label="Today's sprint overview"
              className="rounded-3xl border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] sm:p-7"
              style={{ background: "var(--bg-hero)" }}
            >
              <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-center">
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-4">
                    <ProgressRing
                      value={home.today_xp}
                      max={home.daily_goal_xp}
                      label={`Daily XP goal: ${home.today_xp} of ${home.daily_goal_xp} XP`}
                      color={
                        home.goal_reached
                          ? "var(--accent-mint)"
                          : "var(--accent-saffron)"
                      }
                    />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Today&apos;s XP Goal
                      </p>
                      <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                        {home.today_xp} / {home.daily_goal_xp} XP
                      </p>
                      <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                        {home.goal_reached
                          ? "Target reached! Extra XP still counts toward your next level."
                          : `${Math.max(0, home.daily_goal_xp - home.today_xp)} XP left for today's goal`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to="/practice/daily"
                      className="btn-chunky inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[var(--accent-saffron)] px-6 py-3 text-base font-bold text-[var(--text-on-saffron)] hover:bg-[var(--accent-saffron-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
                    >
                      <span aria-hidden="true">✨</span>
                      <span>Start Daily Mix (5 min)</span>
                    </Link>

                    <Link
                      to={continueHref}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
                    >
                      <span aria-hidden="true">⚡</span>
                      <span>{continueLabel}</span>
                    </Link>

                    <Link
                      to="/study"
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
                    >
                      <span>{dueCount} reviews due</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>

                {/* Streak + 7-day strip */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span aria-hidden="true" className="text-xl">
                        🔥
                      </span>
                      <div>
                        <p className="font-mono text-lg font-bold tabular-nums text-[var(--accent-coral-text)]">
                          {home.streak.current} day streak
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Longest: {home.streak.longest} days
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-violet-text)]"
                        title="Earn 1 Streak Freeze at every 7-day streak (max 3). Protects your streak if you miss 1 day."
                      >
                        <span aria-hidden="true">❄️</span>
                        <span>
                          {home.streak.freezes ?? 0} freeze
                          {(home.streak.freezes ?? 0) === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                        Last 7 days
                      </span>
                    </div>
                  </div>

                  <div
                    className="mt-4 grid grid-cols-7 gap-1.5"
                    aria-label="Last 7 days XP activity"
                  >
                    {home.week_activity.map((day) => {
                      const heightPct =
                        day.xp > 0
                          ? Math.max(18, Math.round((day.xp / maxWeekXp) * 100))
                          : 8;
                      const hitGoal = day.xp >= home.daily_goal_xp;
                      const shortDay = new Date(`${day.date}T00:00:00`).toLocaleDateString(
                        undefined,
                        { weekday: "short" },
                      );
                      return (
                        <div
                          key={day.date}
                          className="flex flex-col items-center gap-1"
                          title={`${day.date}: ${day.xp} XP (${day.answered_count} answered)`}
                        >
                          <div className="flex h-16 w-full items-end justify-center rounded-lg bg-[var(--bg-elevated)] p-1">
                            <div
                              className={`w-full rounded-sm transition-all ${
                                hitGoal
                                  ? "bg-[var(--accent-mint)]"
                                  : day.xp > 0
                                    ? "bg-[var(--accent-saffron)]"
                                    : "bg-[var(--border-subtle)]"
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-medium text-[var(--text-muted)]">
                            {shortDay}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Overall Curriculum Progress (Done vs Remaining) */}
            <section aria-label="Overall mastery progress">
              <Card className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-mint-text)]">
                      Overall Vocabulary Progress
                    </p>
                    <h2 className="mt-0.5 font-display text-lg font-bold text-[var(--text-primary)]">
                      {overallProgress.mastered_items} of {overallProgress.total_items} words mastered ({overallProgress.completion_pct}% done)
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-[var(--accent-mint-soft)] px-3 py-1 font-mono font-semibold text-[var(--accent-mint-text)]">
                      {overallProgress.seen_items} seen
                    </span>
                    <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 font-mono font-semibold text-[var(--text-primary)]">
                      {overallProgress.remaining_to_master} left to master
                    </span>
                    <Link
                      to="/profile"
                      className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-semibold text-[var(--accent-saffron-text)] hover:border-[var(--accent-saffron)]"
                    >
                      Focus settings →
                    </Link>
                  </div>
                </div>

                <div
                  className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
                  role="progressbar"
                  aria-label="Overall vocabulary mastery"
                  aria-valuenow={overallProgress.mastered_items}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(overallProgress.total_items, 1)}
                >
                  <div
                    className="h-full rounded-full bg-[var(--accent-mint)] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, overallProgress.completion_pct)}%`,
                    }}
                  />
                </div>

                {focusTracks.length > 0 && focusTracks.length < 4 && (
                  <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                    Extra Daily Mix priority on:{" "}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {focusTracks
                        .map((t) => TRACK_META[t]?.label ?? t)
                        .join(", ")}
                    </span>
                  </p>
                )}
              </Card>
            </section>

            {/* 4 Practice Track Cards */}
            <section aria-labelledby="tracks-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="tracks-heading"
                    className="font-display text-xl font-bold text-[var(--text-primary)]"
                  >
                    Practice Arena Tracks
                  </h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    Pick a track to practice synonyms, antonyms, idioms, or one-word meanings at your own pace.
                  </p>
                </div>
                <Link
                  to="/practice"
                  className="text-sm font-semibold text-[var(--accent-saffron-text)] hover:underline"
                >
                  Open full arena →
                </Link>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {home.tracks.map((trackItem) => {
                  const meta = TRACK_META[trackItem.track];
                  const isSmallPool = trackItem.can_start && trackItem.total_items <= 15;
                  return (
                    <Card
                      key={trackItem.track}
                      noPadding
                      className="overflow-hidden border-[var(--border-subtle)] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      <div
                        className="h-1.5 w-full"
                        style={{ backgroundColor: meta.accentColor }}
                      />
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span
                              aria-hidden="true"
                              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg font-bold"
                              style={{
                                backgroundColor: meta.accentSoft,
                                color: meta.accentText,
                              }}
                            >
                              {meta.icon}
                            </span>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-bold text-[var(--text-primary)]">
                                  {trackItem.label}
                                </h3>
                                {(trackItem.is_focus || activeFocusSet.has(trackItem.track)) &&
                                  focusTracks.length < 4 && (
                                    <span className="rounded-full bg-[var(--accent-saffron-soft)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-saffron-text)]">
                                      3x Focus
                                    </span>
                                  )}
                              </div>
                              <p className="text-xs text-[var(--text-muted)]">
                                {meta.tagline}
                              </p>
                            </div>
                          </div>

                          <ProgressRing
                            value={trackItem.mastered_items}
                            max={Math.max(trackItem.total_items, 1)}
                            size={54}
                            stroke={6}
                            color={meta.accentColor}
                            label={`${trackItem.label} mastery: ${trackItem.mastered_items} of ${trackItem.total_items}`}
                          />
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--text-muted)]">
                          <span className="font-mono tabular-nums">
                            {trackItem.mastered_items}/{trackItem.total_items} mastered ({Math.max(0, trackItem.total_items - trackItem.mastered_items)} left)
                          </span>
                          <span>•</span>
                          <span className="font-mono tabular-nums">
                            {trackItem.seen_items}/{trackItem.total_items} seen
                          </span>
                          <span>•</span>
                          <span className="font-mono tabular-nums">
                            {trackItem.accuracy !== null && trackItem.accuracy !== undefined
                              ? `${trackItem.accuracy}% accuracy`
                              : "Fresh track"}
                          </span>
                          {trackItem.mistakes_count > 0 && (
                            <>
                              <span>•</span>
                              <Link
                                to={`/practice/${trackItem.track}/mistakes`}
                                className="rounded-full bg-[var(--accent-coral-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent-coral-text)] hover:underline"
                              >
                                {trackItem.mistakes_count === 1
                                  ? "1 mistake"
                                  : `${trackItem.mistakes_count} mistakes`}
                              </Link>
                            </>
                          )}
                        </div>

                        {isSmallPool && (
                          <p className="mt-2.5 text-xs text-[var(--accent-saffron-text)]">
                            Only {trackItem.total_items} words here yet. Add more in Library/Admin.
                          </p>
                        )}

                        {!trackItem.can_start && (
                          <p className="mt-3 rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-muted)]">
                            {trackItem.min_pool_message ||
                              "Need at least 4 words in this category before practice starts."}
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {trackItem.can_start ? (
                            <Link
                              to={`/practice/${trackItem.track}`}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
                            >
                              Practice {meta.shortLabel}
                            </Link>
                          ) : (
                            <Link
                              to="/library"
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-muted)]"
                            >
                              Browse Library
                            </Link>
                          )}

                          {trackItem.mistakes_count > 0 && (
                            <Link
                              to={`/practice/${trackItem.track}/mistakes`}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--accent-coral)]/40 bg-[var(--accent-coral-soft)] px-3.5 py-2 text-xs font-bold text-[var(--accent-coral-text)] hover:opacity-90"
                            >
                              Mistakes ({trackItem.mistakes_count})
                            </Link>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* Word of the Day + Keep Going utility strip */}
            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
              {home.word_of_the_day && (
                <Card className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-saffron-soft)] text-xl"
                      >
                        {resolveIconEmoji(
                          home.word_of_the_day.emoji,
                          trackFromItemType(home.word_of_the_day.item_type),
                        )}
                      </span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
                          Word of the day
                        </p>
                        <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                          {home.word_of_the_day.headword}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-pressed={wotdBookmarked}
                        disabled={bookmarkMutation.isPending}
                        onClick={() =>
                          bookmarkMutation.mutate(home.word_of_the_day!.id)
                        }
                      >
                        {wotdBookmarked ? "★ Saved" : "☆ Bookmark"}
                      </Button>
                      <Link
                        to={`/library/${home.word_of_the_day.id}`}
                        className="inline-flex min-h-[38px] items-center rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        Details
                      </Link>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)]">
                    {home.word_of_the_day.simple_explanation.trim() ||
                      home.word_of_the_day.meaning}
                  </p>
                  {home.word_of_the_day.example_sentence && (
                    <p className="mt-2 rounded-xl bg-[var(--bg-elevated)]/70 px-3 py-2 text-xs italic text-[var(--text-muted)]">
                      &ldquo;{home.word_of_the_day.example_sentence}&rdquo;
                    </p>
                  )}
                </Card>
              )}

              <Card className="p-5 sm:p-6">
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Quick shortcuts
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Jump straight into reviews, challenges, or your Word Vault
                </p>
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  <Link
                    to="/study"
                    className="flex min-h-[52px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
                  >
                    <span>Daily Review</span>
                    <span className="font-mono text-xs text-[var(--accent-saffron-text)]">
                      {dueCount} due
                    </span>
                  </Link>
                  <Link
                    to="/quiz"
                    className="flex min-h-[52px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
                  >
                    <span>Quiz Challenge</span>
                    <span className="text-xs text-[var(--text-muted)]">Timed check</span>
                  </Link>
                  <Link
                    to="/library"
                    className="flex min-h-[52px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
                  >
                    <span>Word Vault</span>
                    <span className="text-xs text-[var(--text-muted)]">Lists &amp; search</span>
                  </Link>
                  <Link
                    to="/practice/mistakes"
                    className="flex min-h-[52px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-coral)]"
                  >
                    <span>Mistake Bank</span>
                    <span className="font-mono text-xs text-[var(--accent-coral-text)]">
                      {home.mistakes_total}
                    </span>
                  </Link>
                </div>
              </Card>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

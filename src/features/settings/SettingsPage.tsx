import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import {
  downloadAnalyticsExport,
  importAnalyticsBackup,
} from "../../api/endpoints";
import type { AnalyticsImportResponse, TargetExam } from "../../api/types";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Input } from "../../components/Input";
import { STUDY_SUMMARY_QUERY_KEY } from "../../lib/queryClient";
import {
  useAuth,
  useDeviceRememberMutation,
  useForgetDeviceMutation,
  useLogoutMutation,
  useUpdatePreferencesMutation,
} from "../auth/useAuth";
import {
  DAILY_XP_PRESETS,
  resolveDisplayName,
  setStoredDisplayName,
} from "../practice/trackMeta";

export function SettingsPage() {
  const { user, deviceSession } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const updatePrefs = useUpdatePreferencesMutation();
  const deviceRememberMutation = useDeviceRememberMutation();
  const forgetDeviceMutation = useForgetDeviceMutation();
  const logoutMutation = useLogoutMutation();
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState<string>(() =>
    resolveDisplayName(user?.id, user?.display_name ?? user?.name),
  );
  const [targetExam, setTargetExam] = useState<TargetExam>(
    user?.preferences.target_exam ?? "both",
  );
  const [dailyGoalXp, setDailyGoalXp] = useState<string>(
    String(user?.preferences.daily_goal_xp ?? 50),
  );
  const [dailyNewLimit, setDailyNewLimit] = useState<string>(
    String(user?.preferences.daily_new_limit ?? 20),
  );
  const [desiredRetention, setDesiredRetention] = useState<string>(
    String((user?.preferences.desired_retention ?? 0.9).toFixed(2)),
  );
  const [darkMode, setDarkMode] = useState<boolean>(
    user?.preferences.dark_mode ?? true,
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<unknown>(null);
  const [importResult, setImportResult] = useState<AnalyticsImportResponse | null>(null);

  useEffect(() => {
    if (!user) return;
    setDisplayName(resolveDisplayName(user.id, user.display_name || user.name));
    setTargetExam(user.preferences.target_exam);
    setDailyGoalXp(String(user.preferences.daily_goal_xp ?? 50));
    setDailyNewLimit(String(user.preferences.daily_new_limit));
    setDesiredRetention(user.preferences.desired_retention.toFixed(2));
    setDarkMode(user.preferences.dark_mode);
  }, [user]);

  function handleSavePreferences(e: FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    setFieldError(null);

    const parsedGoal = Number(dailyGoalXp);
    if (!Number.isInteger(parsedGoal) || parsedGoal < 20 || parsedGoal > 200) {
      setFieldError("Daily XP goal must be a whole number between 20 and 200.");
      return;
    }

    const parsedLimit = Number(dailyNewLimit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 5 || parsedLimit > 50) {
      setFieldError("Daily new-card limit must be a whole number between 5 and 50.");
      return;
    }

    const parsedRetention = Number(desiredRetention);
    if (
      !Number.isFinite(parsedRetention) ||
      parsedRetention < 0.8 ||
      parsedRetention > 0.97
    ) {
      setFieldError("Desired retention must be between 0.80 and 0.97.");
      return;
    }

    if (displayName.trim()) {
      setStoredDisplayName(user?.id, displayName.trim());
    }

    updatePrefs.mutate(
      {
        target_exam: targetExam,
        daily_goal_xp: parsedGoal,
        daily_new_limit: parsedLimit,
        desired_retention: Math.round(parsedRetention * 100) / 100,
        dark_mode: darkMode,
      },
      {
        onSuccess: () => {
          setSavedMsg("Settings saved. Retention changes apply to future scheduling.");
          void queryClient.invalidateQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
          void queryClient.invalidateQueries({ queryKey: ["practice", "home"] });
        },
      },
    );
  }

  async function handleExport() {
    setExportError(null);
    setExporting(true);
    try {
      await downloadAnalyticsExport();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Could not export backup.");
    } finally {
      setExporting(false);
    }
  }

  async function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImportError(null);
    setImportResult(null);
    setImporting(true);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = await importAnalyticsBackup(parsed);
      setImportResult(res);
      void queryClient.invalidateQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["analytics"] });
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    } catch (err) {
      setImportError(err);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] md:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Account &amp; Calibration
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Settings &amp; Data Portability
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Tune daily XP habit, FSRS target retention, theme, or export/restore your JSON backup.
            </p>
          </div>
          <Link
            to="/profile"
            className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-violet)]"
          >
            ← My Profile
          </Link>
        </div>

        <Card>
          <form onSubmit={handleSavePreferences} noValidate className="space-y-5">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Study, Practice &amp; FSRS Preferences
            </h2>

            <ErrorMessage error={updatePrefs.error} />
            {fieldError && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] px-3.5 py-2.5 text-sm text-[var(--accent-coral-text)]"
              >
                {fieldError}
              </div>
            )}
            {savedMsg && (
              <div
                role="status"
                className="rounded-xl border border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] px-3.5 py-2.5 text-sm text-[var(--accent-mint-text)]"
              >
                {savedMsg}
              </div>
            )}

            <Input
              label="Display name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              hint="Used in your Home greeting."
            />

            <div>
              <label
                htmlFor="settings-target-exam"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Learning focus
              </label>
              <select
                id="settings-target-exam"
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value as TargetExam)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-saffron)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-saffron)]/30"
              >
                <option value="tier1">Synonyms &amp; Everyday Fluency</option>
                <option value="tier2">Nuance &amp; Confusing Opposites</option>
                <option value="both">All-Round Word Mastery</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {DAILY_XP_PRESETS.map((preset) => (
                  <button
                    key={preset.xp}
                    type="button"
                    onClick={() => setDailyGoalXp(String(preset.xp))}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      Number(dailyGoalXp) === preset.xp
                        ? "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    {preset.label} ({preset.xp})
                  </button>
                ))}
              </div>
              <Input
                label="Daily XP goal (20–200)"
                type="number"
                min={20}
                max={200}
                value={dailyGoalXp}
                onChange={(e) => setDailyGoalXp(e.target.value)}
                hint="Practice Arena XP target for each day."
              />
            </div>

            <Input
              label="Daily new-card limit (5–50)"
              type="number"
              min={5}
              max={50}
              value={dailyNewLimit}
              onChange={(e) => setDailyNewLimit(e.target.value)}
              hint="New words/idioms introduced in Daily FSRS Review each IST day."
            />

            <div>
              <label
                htmlFor="settings-retention"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Desired retention ({desiredRetention})
              </label>
              <div className="mt-1.5 flex items-center gap-4">
                <input
                  id="settings-retention"
                  type="range"
                  min={0.8}
                  max={0.97}
                  step={0.01}
                  value={desiredRetention}
                  onChange={(e) => setDesiredRetention(e.target.value)}
                  className="h-2 w-full cursor-pointer accent-[var(--accent-saffron)]"
                />
                <input
                  type="number"
                  aria-label="Desired retention numeric value"
                  min={0.8}
                  max={0.97}
                  step={0.01}
                  value={desiredRetention}
                  onChange={(e) => setDesiredRetention(e.target.value)}
                  className="min-h-[40px] w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-sm text-[var(--text-primary)]"
                />
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                Trade-off: Higher retention (0.93–0.97) boosts exam recall but creates shorter
                intervals and more daily reviews; lower retention (0.80–0.86) cuts workload. Changes
                affect future reviews only.
              </p>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3.5">
              <span>
                <span className="block text-sm font-medium text-[var(--text-primary)]">
                  Dark mode
                </span>
                <span className="block text-xs text-[var(--text-muted)]">
                  Persisted to your account across devices and reloads.
                </span>
              </span>
              <input
                type="checkbox"
                checked={darkMode}
                onChange={(e) => setDarkMode(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-saffron)]"
              />
            </label>

            <Button type="submit" isLoading={updatePrefs.isPending}>
              Save Preferences
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                This Device &amp; Sign-In
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Control whether{" "}
                <span className="font-semibold text-[var(--text-primary)]">
                  {deviceSession?.device_label ?? "this browser"}
                </span>{" "}
                keeps you signed in automatically and saves your member details for 1-click sign-in.
              </p>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                deviceSession?.is_device_remembered
                  ? "bg-[var(--accent-mint-soft)] text-[var(--accent-mint-text)]"
                  : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              }`}
            >
              {deviceSession?.is_device_remembered
                ? "✓ Kept signed in (90 days)"
                : "Session-only right now"}
            </span>
          </div>

          {deviceNotice && (
            <div
              role="status"
              className="rounded-xl border border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-mint-text)]"
            >
              {deviceNotice}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!deviceSession?.is_device_remembered ? (
              <Button
                type="button"
                isLoading={deviceRememberMutation.isPending}
                onClick={() => {
                  deviceRememberMutation.mutate(
                    { keep_signed_in: true, save_member_details: true },
                    {
                      onSuccess: () =>
                        setDeviceNotice(
                          "You'll stay signed in on this device for up to 90 days.",
                        ),
                    },
                  );
                }}
              >
                Keep me signed in on this device
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                isLoading={deviceRememberMutation.isPending}
                onClick={() => {
                  deviceRememberMutation.mutate(
                    { keep_signed_in: false, save_member_details: true },
                    {
                      onSuccess: () =>
                        setDeviceNotice(
                          "Switched to session-only mode. Your member details remain saved for 1-click sign-in.",
                        ),
                    },
                  );
                }}
              >
                Switch to session-only
              </Button>
            )}

            {(deviceSession?.quick_sign_in_saved || deviceSession?.is_device_remembered) && (
              <Button
                type="button"
                variant="secondary"
                isLoading={forgetDeviceMutation.isPending}
                onClick={() => {
                  forgetDeviceMutation.mutate(undefined, {
                    onSuccess: () =>
                      setDeviceNotice("Removed saved member details from this device."),
                  });
                }}
              >
                Forget saved details
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              isLoading={logoutMutation.isPending}
              onClick={() => {
                logoutMutation.mutate(
                  { forget_device: true },
                  {
                    onSuccess: () => navigate("/login", { replace: true }),
                  },
                );
              }}
            >
              Sign out &amp; forget device
            </Button>
          </div>
        </Card>

        <Card className="space-y-5">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Export &amp; Restore Progress
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Download your complete FSRS progress, review logs, quiz history, and preferences as
              JSON, or restore from a previous backup.
            </p>
          </div>

          {exportError && <ErrorMessage error={exportError} />}
          {Boolean(importError) && <ErrorMessage error={importError} />}

          {importResult && (
            <div
              role="status"
              className="rounded-xl border border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] p-3.5 text-xs text-[var(--accent-mint-text)]"
            >
              <p className="font-semibold">Backup imported successfully:</p>
              <p className="mt-1">
                Progress upserted: {importResult.imported.progress_upserted} · Review logs added:{" "}
                {importResult.imported.review_logs_added} · Quizzes added:{" "}
                {importResult.imported.quiz_sessions_added}
              </p>
              {importResult.skipped_unknown_slugs.length > 0 && (
                <p className="mt-1 text-[var(--accent-saffron-text)]">
                  Skipped unknown slugs: {importResult.skipped_unknown_slugs.join(", ")}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={handleExport} isLoading={exporting}>
              Export Data (JSON)
            </Button>

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-within:ring-2 focus-within:ring-[var(--accent-saffron)]">
              <span>{importing ? "Importing..." : "Import Backup JSON"}</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                disabled={importing}
                className="sr-only"
              />
            </label>
          </div>
        </Card>
      </main>
    </div>
  );
}

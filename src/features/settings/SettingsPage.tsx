import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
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
import { useAuth, useUpdatePreferencesMutation } from "../auth/useAuth";

export function SettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const updatePrefs = useUpdatePreferencesMutation();

  const [targetExam, setTargetExam] = useState<TargetExam>(
    user?.preferences.target_exam ?? "both",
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
    setTargetExam(user.preferences.target_exam);
    setDailyNewLimit(String(user.preferences.daily_new_limit));
    setDesiredRetention(user.preferences.desired_retention.toFixed(2));
    setDarkMode(user.preferences.dark_mode);
  }, [user]);

  function handleSavePreferences(e: FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    setFieldError(null);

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

    updatePrefs.mutate(
      {
        target_exam: targetExam,
        daily_new_limit: parsedLimit,
        desired_retention: Math.round(parsedRetention * 100) / 100,
        dark_mode: darkMode,
      },
      {
        onSuccess: () => {
          setSavedMsg("Settings saved. Retention changes apply to future scheduling.");
          queryClient.invalidateQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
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
      queryClient.invalidateQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    } catch (err) {
      setImportError(err);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Settings &amp; Data Portability
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Tune daily pace, FSRS target retention, theme, or export/restore your JSON backup.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSavePreferences} noValidate className="space-y-5">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Study &amp; FSRS Preferences
            </h2>

            <ErrorMessage error={updatePrefs.error} />
            {fieldError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
              >
                {fieldError}
              </div>
            )}
            {savedMsg && (
              <div
                role="status"
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
              >
                {savedMsg}
              </div>
            )}

            <div>
              <label
                htmlFor="settings-target-exam"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Target exam
              </label>
              <select
                id="settings-target-exam"
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value as TargetExam)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="tier1">SSC CGL Tier 1</option>
                <option value="tier2">SSC CGL Tier 2</option>
                <option value="both">Both Tier 1 &amp; Tier 2</option>
              </select>
            </div>

            <Input
              label="Daily new-card limit (5–50)"
              type="number"
              min={5}
              max={50}
              value={dailyNewLimit}
              onChange={(e) => setDailyNewLimit(e.target.value)}
              hint="New words/idioms introduced each IST day."
            />

            <div>
              <label
                htmlFor="settings-retention"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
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
                  className="h-2 w-full cursor-pointer accent-indigo-600"
                />
                <input
                  type="number"
                  aria-label="Desired retention numeric value"
                  min={0.8}
                  max={0.97}
                  step={0.01}
                  value={desiredRetention}
                  onChange={(e) => setDesiredRetention(e.target.value)}
                  className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                Trade-off: Higher retention (0.93–0.97) boosts exam recall but creates shorter
                intervals and more daily reviews; lower retention (0.80–0.86) cuts workload. Changes
                affect future reviews only.
              </p>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3.5 dark:border-slate-700">
              <span>
                <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Dark mode
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-300">
                  Persisted to your account across devices and reloads.
                </span>
              </span>
              <input
                type="checkbox"
                checked={darkMode}
                onChange={(e) => setDarkMode(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>

            <Button type="submit" isLoading={updatePrefs.isPending}>
              Save Preferences
            </Button>
          </form>
        </Card>

        <Card className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Export &amp; Restore Progress
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Download your complete FSRS progress, review logs, quiz history, and preferences as
              JSON, or restore from a previous backup.
            </p>
          </div>

          {exportError && <ErrorMessage error={exportError} />}
          {Boolean(importError) && <ErrorMessage error={importError} />}

          {importResult && (
            <div
              role="status"
              className="rounded-lg border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
            >
              <p className="font-semibold">Backup imported successfully:</p>
              <p className="mt-1">
                Progress upserted: {importResult.imported.progress_upserted} · Review logs added:{" "}
                {importResult.imported.review_logs_added} · Quizzes added:{" "}
                {importResult.imported.quiz_sessions_added}
              </p>
              {importResult.skipped_unknown_slugs.length > 0 && (
                <p className="mt-1 text-amber-800 dark:text-amber-300">
                  Skipped unknown slugs: {importResult.skipped_unknown_slugs.join(", ")}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={handleExport} isLoading={exporting}>
              Export Data (JSON)
            </Button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-within:ring-2 focus-within:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">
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

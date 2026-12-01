import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router";
import type { TargetExam } from "../../api/types";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Input } from "../../components/Input";
import { useAuth, useUpdatePreferencesMutation } from "../auth/useAuth";

const EXAM_OPTIONS: Array<{ value: TargetExam; title: string; desc: string }> = [
  { value: "tier1", title: "SSC CGL Tier 1", desc: "Focus on speed across 25 English questions" },
  { value: "tier2", title: "SSC CGL Tier 2", desc: "High-accuracy +3 / -1 vocabulary & idioms mastery" },
  { value: "both", title: "Both Tier 1 & Tier 2", desc: "Balanced daily sprint & deep retention" },
];

const DAILY_LIMIT_PRESETS = [10, 20, 35] as const;

export function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const updatePrefs = useUpdatePreferencesMutation();

  const [targetExam, setTargetExam] = useState<TargetExam>(
    user?.preferences.target_exam ?? "both",
  );
  const [dailyLimit, setDailyLimit] = useState<string>(
    String(user?.preferences.daily_new_limit ?? 20),
  );
  const [limitError, setLimitError] = useState<string | undefined>();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = Number(dailyLimit);
    if (!Number.isInteger(parsed) || parsed < 5 || parsed > 50) {
      setLimitError("Daily new-card limit must be a whole number between 5 and 50.");
      return;
    }
    setLimitError(undefined);

    updatePrefs.mutate(
      {
        target_exam: targetExam,
        daily_new_limit: parsed,
        onboarding_completed: true,
      },
      {
        onSuccess: () => {
          navigate("/dashboard", { replace: true });
        },
      },
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Personalize your study plan
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Set your SSC CGL target and daily new-card pace. You can adjust this later.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <ErrorMessage error={updatePrefs.error} />

            <fieldset className="space-y-2.5">
              <legend className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Target exam tier
              </legend>
              <div className="grid gap-2.5">
                {EXAM_OPTIONS.map((opt) => {
                  const selected = targetExam === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40"
                          : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
                      }`}
                    >
                      <input
                        type="radio"
                        name="target_exam"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setTargetExam(opt.value)}
                        className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {opt.title}
                        </span>
                        <span className="block text-xs text-slate-600 dark:text-slate-400">
                          {opt.desc}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                New cards per day (5–50)
              </p>
              <div className="flex flex-wrap gap-2">
                {DAILY_LIMIT_PRESETS.map((preset) => {
                  const active = Number(dailyLimit) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDailyLimit(String(preset));
                        setLimitError(undefined);
                      }}
                      className={`rounded-lg border px-4 py-2 font-mono text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        active
                          ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-600"
                          : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {preset} / day
                    </button>
                  );
                })}
              </div>

              <Input
                label="Or custom daily limit"
                type="number"
                min={5}
                max={50}
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                error={limitError}
                hint="Recommended: 20 new cards/day (~8–10 mins including reviews)."
              />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              isLoading={updatePrefs.isPending}
            >
              Save &amp; continue to Dashboard
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}

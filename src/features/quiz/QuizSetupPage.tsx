import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { fetchQuizPresets, startQuiz } from "../../api/endpoints";
import type { QuizMode } from "../../api/types";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Input } from "../../components/Input";
import { Spinner } from "../../components/Spinner";

const MODE_OPTIONS: Array<{ value: QuizMode; label: string; desc: string }> = [
  { value: "mixed", label: "Mixed (SSC Standard)", desc: "Synonyms, Antonyms & Idioms combined" },
  { value: "synonyms", label: "Synonyms Only", desc: "Nearest in meaning drills" },
  { value: "antonyms", label: "Antonyms Only", desc: "Opposite in meaning drills" },
  { value: "idioms", label: "Idioms & Phrases", desc: "Meaning identification" },
  { value: "weak", label: "Weak Words", desc: "Leeches and low-accuracy history" },
  { value: "leeches", label: "Leeches Only", desc: "Items with 3+ lapses" },
  { value: "bookmarked", label: "Bookmarked Only", desc: "Your starred items" },
];

export function QuizSetupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMode = (searchParams.get("mode") as QuizMode) || "mixed";

  const presetsQuery = useQuery({
    queryKey: ["quiz", "presets"],
    queryFn: fetchQuizPresets,
  });

  const presets = presetsQuery.data?.presets ?? [];
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [mode, setMode] = useState<QuizMode>(
    MODE_OPTIONS.some((m) => m.value === initialMode) ? initialMode : "mixed",
  );
  const [questionCountOverride, setQuestionCountOverride] = useState<string>("10");
  const [secondsOverride, setSecondsOverride] = useState<string>("36");
  const [formError, setFormError] = useState<string | null>(null);

  const activePresetCode = selectedCode || presets[0]?.code || "tier1";
  const activePreset = presets.find((p) => p.code === activePresetCode);

  const startMutation = useMutation({
    mutationFn: startQuiz,
    onSuccess: (session) => {
      navigate(`/quiz/${session.id}`);
    },
  });

  function handleStart(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const qCount = Number(questionCountOverride);
    if (!Number.isInteger(qCount) || qCount < 1 || qCount > 50) {
      setFormError("Question count must be a whole number between 1 and 50.");
      return;
    }

    const spq = Number(secondsOverride);
    if (!Number.isInteger(spq) || spq < 5 || spq > 120) {
      setFormError("Seconds per question must be between 5 and 120.");
      return;
    }

    startMutation.mutate({
      preset_code: activePresetCode,
      mode,
      question_count: qCount,
      seconds_per_question: spq,
    });
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] md:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Exam Simulation
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Timed SSC Quiz
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Server-timed, server-graded MCQ drills with official SSC CGL marking schemes.
            </p>
          </div>
          <Link to="/quiz/history">
            <Button variant="secondary" size="sm">
              Past Attempts
            </Button>
          </Link>
        </div>

        {presetsQuery.isLoading ? (
          <div className="flex justify-center py-12 text-indigo-600 dark:text-indigo-400">
            <Spinner size="lg" label="Loading quiz presets" />
          </div>
        ) : presetsQuery.isError ? (
          <ErrorMessage error={presetsQuery.error} />
        ) : (
          <form onSubmit={handleStart} className="space-y-6">
            <ErrorMessage error={formError ?? startMutation.error} />

            <Card className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                1. Exam Marking Preset
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {presets.map((preset) => {
                  const selected = preset.code === activePresetCode;
                  return (
                    <label
                      key={preset.code}
                      className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40"
                          : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="preset_code"
                        value={preset.code}
                        checked={selected}
                        onChange={() => {
                          setSelectedCode(preset.code);
                          setSecondsOverride(String(preset.seconds_per_question));
                        }}
                        className="sr-only"
                      />
                      <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {preset.name}
                      </span>
                      <span className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                        +{preset.positive_mark} / -{preset.negative_mark} · 0 skip
                      </span>
                      <span className="mt-2 block text-xs text-slate-600 dark:text-slate-400">
                        {preset.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </Card>

            <Card className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                2. Question Pool &amp; Timing
              </h2>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {MODE_OPTIONS.map((opt) => {
                  const selected = mode === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40"
                          : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="mode"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setMode(opt.value)}
                        className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>
                        <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                          {opt.label}
                        </span>
                        <span className="block text-xs text-slate-600 dark:text-slate-400">
                          {opt.desc}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="grid gap-4 pt-2 sm:grid-cols-2">
                <Input
                  label="Number of questions (1–50)"
                  type="number"
                  min={1}
                  max={50}
                  value={questionCountOverride}
                  onChange={(e) => setQuestionCountOverride(e.target.value)}
                  hint={`Preset default: ${activePreset?.question_count ?? 25}`}
                />
                <Input
                  label="Seconds per question (5–120)"
                  type="number"
                  min={5}
                  max={120}
                  value={secondsOverride}
                  onChange={(e) => setSecondsOverride(e.target.value)}
                  hint={`Total limit: ${Math.round(
                    ((Number(questionCountOverride) || 0) * (Number(secondsOverride) || 0)) / 60,
                  )} min(s)`}
                />
              </div>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" size="lg" isLoading={startMutation.isPending}>
                Start Timed Quiz
              </Button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

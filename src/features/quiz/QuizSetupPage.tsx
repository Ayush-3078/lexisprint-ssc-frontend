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
  { value: "mixed", label: "Mixed (All Categories)", desc: "Synonyms, Antonyms & Idioms combined" },
  { value: "synonyms", label: "Synonyms Only", desc: "Nearest in meaning drills" },
  { value: "antonyms", label: "Antonyms Only", desc: "Opposite in meaning drills" },
  { value: "idioms", label: "Idioms & Phrases", desc: "Meaning identification" },
  { value: "weak", label: "Weak Words", desc: "Words that tripped you up recently" },
  { value: "leeches", label: "Tricky Words", desc: "Items with 3+ lapses" },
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
  const defaultPreset =
    presets.find((p) => p.code === "everyday") ?? presets[0];

  const [selectedCode, setSelectedCode] = useState<string>("");
  const [mode, setMode] = useState<QuizMode>(
    MODE_OPTIONS.some((m) => m.value === initialMode) ? initialMode : "mixed",
  );
  const [questionCountOverride, setQuestionCountOverride] = useState<string>("10");
  const [secondsOverride, setSecondsOverride] = useState<string>("45");
  const [formError, setFormError] = useState<string | null>(null);

  const activePresetCode = selectedCode || defaultPreset?.code || "everyday";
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
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Quick Challenge
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Timed Vocabulary Quiz
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Timed multiple-choice quizzes with instant explanations and accuracy tracking.
            </p>
          </div>
          <Link to="/quiz/history">
            <Button variant="secondary" size="sm">
              Past Attempts
            </Button>
          </Link>
        </div>

        {presetsQuery.isLoading ? (
          <div className="flex justify-center py-12 text-[var(--accent-saffron-text)]">
            <Spinner size="lg" label="Loading quiz modes" />
          </div>
        ) : presetsQuery.isError ? (
          <ErrorMessage error={presetsQuery.error} />
        ) : (
          <form onSubmit={handleStart} className="space-y-6">
            <ErrorMessage error={formError ?? startMutation.error} />

            <Card className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                1. Challenge Style
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {presets.map((preset) => {
                  const selected = preset.code === activePresetCode;
                  const noPenalty = preset.negative_mark === 0;
                  return (
                    <label
                      key={preset.code}
                      className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                        selected
                          ? "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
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
                      <div className="flex items-center justify-between gap-2">
                        <span className="block text-sm font-bold text-[var(--text-primary)]">
                          {preset.name}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                            noPenalty
                              ? "bg-[var(--accent-mint-soft)] text-[var(--accent-mint-text)]"
                              : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                          }`}
                        >
                          {noPenalty
                            ? `+${preset.positive_mark} · no penalty`
                            : `+${preset.positive_mark} / -${preset.negative_mark}`}
                        </span>
                      </div>
                      <span className="mt-2 block text-xs text-[var(--text-muted)]">
                        {preset.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </Card>

            <Card className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                2. Question Pool &amp; Timing
              </h2>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {MODE_OPTIONS.map((opt) => {
                  const selected = mode === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                        selected
                          ? "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="mode"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setMode(opt.value)}
                        className="mt-0.5 accent-[var(--accent-saffron)]"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-[var(--text-primary)]">
                          {opt.label}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)]">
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
                  hint={`Suggested count: ${activePreset?.question_count ?? 10}`}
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

import { useEffect, useState } from "react";
import { getSpeedBand, type PauseableTimer } from "./timer";

interface ReactionTimerBadgeProps {
  timer: PauseableTimer;
  running: boolean;
  frozenMs: number;
}

export function ReactionTimerBadge({ timer, running, frozenMs }: ReactionTimerBadgeProps) {
  const [displayMs, setDisplayMs] = useState<number>(() =>
    running ? timer.elapsedMs() : frozenMs,
  );

  useEffect(() => {
    if (!running) {
      setDisplayMs(frozenMs);
      return;
    }
    setDisplayMs(timer.elapsedMs());
    const id = window.setInterval(() => {
      setDisplayMs(timer.elapsedMs());
    }, 100);
    return () => window.clearInterval(id);
  }, [running, frozenMs, timer]);

  const seconds = (displayMs / 1000).toFixed(1);
  const { label, colorClass } = getSpeedBand(displayMs);

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 ${colorClass}`}
      aria-label={`Elapsed recall time ${seconds} seconds, ${label}`}
    >
      <span aria-hidden="true">⏱</span>
      <span className="font-mono font-semibold tabular-nums">{seconds}s</span>
      <span className="hidden sm:inline">· {label}</span>
    </div>
  );
}

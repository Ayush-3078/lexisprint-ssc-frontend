export interface Clock {
  now(): number;
}

const defaultClock: Clock = {
  now: () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
};

export interface PauseableTimer {
  start(): void;
  pause(): void;
  resume(): void;
  stop(): number;
  elapsedMs(): number;
  isPaused(): boolean;
}

/**
 * High-precision reaction timer backed by performance.now() (or injectable clock)
 * that pauses cleanly while the browser tab is hidden.
 */
export function createPauseableTimer(clock: Clock = defaultClock): PauseableTimer {
  let accumulated = 0;
  let runningSince: number | null = null;
  let paused = false;

  return {
    start() {
      accumulated = 0;
      runningSince = clock.now();
      paused = false;
    },
    pause() {
      if (runningSince !== null && !paused) {
        accumulated += Math.max(0, clock.now() - runningSince);
        runningSince = null;
        paused = true;
      }
    },
    resume() {
      if (paused && runningSince === null) {
        runningSince = clock.now();
        paused = false;
      }
    },
    stop() {
      if (runningSince !== null) {
        accumulated += Math.max(0, clock.now() - runningSince);
        runningSince = null;
      }
      paused = false;
      return Math.round(accumulated);
    },
    elapsedMs() {
      if (runningSince !== null) {
        return Math.round(accumulated + Math.max(0, clock.now() - runningSince));
      }
      return Math.round(accumulated);
    },
    isPaused() {
      return paused;
    },
  };
}

export interface SpeedBand {
  band: "fast" | "moderate" | "slow";
  label: string;
  colorClass: string;
}

export function getSpeedBand(reactionMs: number): SpeedBand {
  if (reactionMs < 4000) {
    return {
      band: "fast",
      label: "Fast (<4s)",
      colorClass: "text-emerald-600 dark:text-emerald-400",
    };
  }
  if (reactionMs <= 10000) {
    return {
      band: "moderate",
      label: "Steady (4-10s)",
      colorClass: "text-amber-600 dark:text-amber-400",
    };
  }
  return {
    band: "slow",
    label: "Slow (>10s)",
    colorClass: "text-rose-600 dark:text-rose-400",
  };
}

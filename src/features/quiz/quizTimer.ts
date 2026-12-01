export function computeServerOffsetMs(
  serverTimeIso: string,
  localNowMs: number = Date.now(),
): number {
  const serverMs = Date.parse(serverTimeIso);
  if (Number.isNaN(serverMs)) {
    return 0;
  }
  return serverMs - localNowMs;
}

export function computeRemainingMs(
  deadlineIso: string,
  serverOffsetMs: number,
  localNowMs: number = Date.now(),
): number {
  const deadlineMs = Date.parse(deadlineIso);
  if (Number.isNaN(deadlineMs)) {
    return 0;
  }
  const correctedNow = localNowMs + serverOffsetMs;
  return Math.max(0, deadlineMs - correctedNow);
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.ceil(Math.max(0, remainingMs) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

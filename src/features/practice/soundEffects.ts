const SOUND_KEY = "lexisprint_sound_enabled";

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(SOUND_KEY);
  return raw === null ? true : raw !== "false";
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SOUND_KEY, enabled ? "true" : "false");
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainLevel = 0.08,
  delaySec = 0,
): void {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, (delaySec + durationSec + 0.1) * 1000);
  } catch {
    // Ignore audio context restrictions
  }
}

export function playCorrectChime(combo = 1): void {
  if (!isSoundEnabled()) return;
  const step = Math.min(combo, 6) * 20;
  playTone(523.25 + step, 0.14, "triangle", 0.08, 0);
  playTone(659.25 + step, 0.18, "triangle", 0.08, 0.08);
}

export function playWrongThud(): void {
  if (!isSoundEnabled()) return;
  playTone(210, 0.18, "sine", 0.07, 0);
}

export function playCelebrationFanfare(): void {
  if (!isSoundEnabled()) return;
  playTone(523.25, 0.14, "triangle", 0.08, 0);
  playTone(659.25, 0.14, "triangle", 0.08, 0.09);
  playTone(783.99, 0.24, "triangle", 0.09, 0.18);
}

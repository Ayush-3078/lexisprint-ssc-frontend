import { evaluatePasswordStrength } from "../features/auth/authValidation";

interface StrengthMeterProps {
  password: string;
}

export function StrengthMeter({ password }: StrengthMeterProps) {
  if (!password) return null;
  const result = evaluatePasswordStrength(password);

  const barColors: Record<number, string> = {
    1: "bg-[var(--accent-coral)]",
    2: "bg-[var(--accent-saffron)]",
    3: "bg-[var(--accent-mint)]",
    4: "bg-[var(--accent-mint)]",
  };

  const labelColors: Record<number, string> = {
    1: "text-[var(--accent-coral-text)]",
    2: "text-[var(--accent-saffron-text)]",
    3: "text-[var(--accent-mint-text)]",
    4: "text-[var(--accent-mint-text)]",
  };

  return (
    <div className="space-y-1.5 px-1 pt-0.5" aria-live="polite">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-[var(--text-muted)]">Password strength</span>
        <span className={`font-mono font-bold ${labelColors[result.score]}`}>
          {result.label}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={result.score}
        aria-valuetext={result.label}
        className="grid grid-cols-4 gap-1.5"
      >
        {[1, 2, 3, 4].map((seg) => (
          <div
            key={seg}
            className={`h-1.5 rounded-full transition-colors duration-200 ${
              seg <= result.score ? barColors[result.score] : "bg-[var(--bg-elevated)]"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

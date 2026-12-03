import { useId, useState } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";

interface FloatingLabelInputProps extends ComponentPropsWithRef<"input"> {
  label: string;
  value: string;
  error?: string;
  hint?: string;
  isValid?: boolean;
  shake?: boolean;
  rightElement?: ReactNode;
}

/**
 * Accessible floating-label input: real <label htmlFor>, animated focus ring,
 * valid tick badge, and aria-live error feedback.
 */
export function FloatingLabelInput({
  label,
  value,
  error,
  hint,
  isValid = false,
  shake = false,
  rightElement,
  id,
  className = "",
  placeholder: customPlaceholder,
  onFocus,
  onBlur,
  ...rest
}: FloatingLabelInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint && !error ? `${inputId}-hint` : undefined;
  const [focused, setFocused] = useState(false);

  const floated = focused || value.length > 0;

  return (
    <div className={`space-y-1.5 ${shake && error ? "animate-field-shake" : ""}`}>
      <div className="relative">
        <input
          id={inputId}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={errorId ?? hintId}
          placeholder={floated ? customPlaceholder ?? " " : " "}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={`peer min-h-[58px] w-full rounded-2xl border bg-[var(--bg-surface)] px-4 pb-2 pt-6 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 transition-colors focus:outline-none focus:ring-2 ${
            rightElement && isValid && !error
              ? "pr-24"
              : rightElement
                ? "pr-16"
                : isValid && !error
                  ? "pr-10"
                  : ""
          } ${
            error
              ? "border-[var(--accent-coral)] focus:border-[var(--accent-coral)] focus:ring-[var(--accent-coral)]/25"
              : "border-[var(--border-subtle)] focus:border-[var(--accent-saffron)] focus:ring-[var(--accent-saffron)]/25"
          } ${className}`}
          {...rest}
        />

        <label
          htmlFor={inputId}
          className={`pointer-events-none absolute left-4 right-4 truncate origin-left transition-all duration-150 ${
            floated
              ? "top-1.5 text-[11px] font-semibold tracking-wide"
              : "top-1/2 -translate-y-1/2 text-sm font-medium"
          } ${
            error
              ? "text-[var(--accent-coral-text)]"
              : focused
                ? "text-[var(--accent-saffron-text)]"
                : "text-[var(--text-muted)]"
          }`}
        >
          {label}
        </label>

        {(isValid && !error) || rightElement ? (
          <div className="absolute inset-y-0 right-2.5 flex items-center gap-1.5">
            {isValid && !error && (
              <span
                aria-hidden="true"
                className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-mint-soft)] text-[11px] font-bold text-[var(--accent-mint-text)]"
              >
                ✓
              </span>
            )}
            {rightElement}
          </div>
        ) : null}
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          aria-live="polite"
          className="px-1 text-xs font-medium text-[var(--accent-coral-text)]"
        >
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="px-1 text-xs text-[var(--text-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
}

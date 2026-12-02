import type { ComponentPropsWithRef } from "react";
import { Spinner } from "./Spinner";

export type PrimaryButtonState = "idle" | "loading" | "success";

interface PrimaryButton3DProps extends Omit<ComponentPropsWithRef<"button">, "children"> {
  state?: PrimaryButtonState;
  idleLabel: string;
  loadingLabel?: string;
  successLabel?: string;
}

/**
 * Tactile 3D saffron CTA with pressed physics, loading spinner morph,
 * and brief celebratory success check state.
 */
export function PrimaryButton3D({
  state = "idle",
  idleLabel,
  loadingLabel = "Working...",
  successLabel = "Done!",
  disabled,
  className = "",
  type = "button",
  ...rest
}: PrimaryButton3DProps) {
  const isBusy = state === "loading" || state === "success";

  return (
    <button
      type={type}
      disabled={disabled || isBusy}
      className={`btn-chunky inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-6 py-3 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] disabled:cursor-not-allowed disabled:opacity-90 ${
        state === "success"
          ? "bg-[var(--accent-mint)] text-[#0B0F1A]"
          : "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)] hover:bg-[var(--accent-saffron-hover)]"
      } ${className}`}
      {...rest}
    >
      {state === "loading" && <Spinner size="sm" />}
      {state === "success" && (
        <span aria-hidden="true" className="text-lg font-extrabold">
          ✓
        </span>
      )}
      <span>
        {state === "loading"
          ? loadingLabel
          : state === "success"
            ? successLabel
            : idleLabel}
      </span>
    </button>
  );
}

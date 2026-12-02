import { useState } from "react";
import type { RefObject } from "react";
import { FloatingLabelInput } from "./FloatingLabelInput";

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  autoComplete?: string;
  isValid?: boolean;
  shake?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onFocusChange?: (focused: boolean) => void;
  onVisibilityChange?: (visible: boolean) => void;
  onBlurValidate?: () => void;
}

/**
 * Password field with floating label, Show/Hide toggle, Caps Lock detector,
 * and focus/visibility hooks so Spark knows when to cover eyes or peek.
 */
export function PasswordField({
  label,
  value,
  onChange,
  error,
  hint,
  autoComplete = "current-password",
  isValid = false,
  shake = false,
  inputRef,
  onFocusChange,
  onVisibilityChange,
  onBlurValidate,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  function handleToggleVisible() {
    const next = !visible;
    setVisible(next);
    onVisibilityChange?.(next);
  }

  function checkCapsLock(e: React.KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }

  return (
    <div className="space-y-1.5">
      <FloatingLabelInput
        ref={inputRef}
        label={label}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        hint={hint}
        isValid={isValid}
        shake={shake}
        autoComplete={autoComplete}
        onKeyDown={checkCapsLock}
        onKeyUp={checkCapsLock}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => {
          onFocusChange?.(false);
          setCapsLockOn(false);
          onBlurValidate?.();
        }}
        rightElement={
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleVisible}
            aria-pressed={visible}
            aria-label={visible ? "Hide password" : "Show password"}
            className="rounded-lg px-2 py-1 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
          >
            {visible ? "Hide" : "Show"}
          </button>
        }
      />

      {capsLockOn && (
        <p
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-1 text-xs font-medium text-[var(--accent-saffron-text)]"
        >
          <span aria-hidden="true">⇪</span>
          <span>Caps Lock is on</span>
        </p>
      )}
    </div>
  );
}

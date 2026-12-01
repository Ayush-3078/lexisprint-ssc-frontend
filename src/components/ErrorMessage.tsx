import { ApiError } from "../api/client";

interface ErrorMessageProps {
  error: unknown;
  className?: string;
}

function formatErrorMessages(error: unknown): string[] {
  if (!error) {
    return [];
  }
  if (typeof error === "string") {
    return [error];
  }
  if (error instanceof ApiError) {
    if (error.details && typeof error.details === "object" && !Array.isArray(error.details)) {
      const fieldMessages: string[] = [];
      for (const [field, msgs] of Object.entries(error.details)) {
        if (Array.isArray(msgs)) {
          for (const msg of msgs) {
            fieldMessages.push(field === "non_field_errors" ? msg : `${field}: ${msg}`);
          }
        }
      }
      if (fieldMessages.length > 0) {
        return fieldMessages;
      }
    }
    if (Array.isArray(error.details) && error.details.length > 0) {
      return error.details.map(String);
    }
    return [error.message];
  }
  if (error instanceof Error) {
    return [error.message];
  }
  return ["Something went wrong. Please try again."];
}

export function ErrorMessage({ error, className = "" }: ErrorMessageProps) {
  const messages = formatErrorMessages(error);
  if (messages.length === 0) {
    return null;
  }

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-200 ${className}`}
    >
      {messages.length === 1 ? (
        <p>{messages[0]}</p>
      ) : (
        <ul className="list-disc space-y-1 pl-4">
          {messages.map((msg, idx) => (
            <li key={idx}>{msg}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

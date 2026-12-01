interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
}

const SIZE_MAP = {
  sm: "h-4 w-4 border-2",
  md: "h-6 w-6 border-2",
  lg: "h-8 w-8 border-3",
};

export function Spinner({ size = "md", label = "Loading..." }: SpinnerProps) {
  return (
    <span role="status" className="inline-flex items-center">
      <span
        aria-hidden="true"
        className={`animate-spin rounded-full border-current border-t-transparent ${SIZE_MAP[size]}`}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

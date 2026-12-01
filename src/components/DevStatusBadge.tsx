import { useQuery } from "@tanstack/react-query";
import { fetchHealth } from "../api/endpoints";

export function DevStatusBadge() {
  const { data, isError, isLoading } = useQuery({
    queryKey: ["system", "health"],
    queryFn: fetchHealth,
    refetchInterval: 60_000,
  });

  if (!import.meta.env.DEV) {
    return null;
  }

  const backendOk = !isLoading && !isError && data?.status === "ok";
  const dbOk = backendOk && data?.db === "up";

  return (
    <footer
      aria-label="Development system status"
      className="fixed bottom-3 right-3 z-40 hidden sm:flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-xs font-mono text-slate-600 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300"
    >
      <span className="inline-flex items-center gap-1">
        <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
        FE: OK
      </span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <span
          className={`h-2 w-2 rounded-full ${
            isLoading ? "bg-amber-400" : backendOk ? "bg-emerald-500" : "bg-rose-500"
          }`}
          aria-hidden="true"
        />
        BE: {isLoading ? "..." : backendOk ? "OK" : "Down"}
      </span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <span
          className={`h-2 w-2 rounded-full ${
            isLoading ? "bg-amber-400" : dbOk ? "bg-emerald-500" : "bg-rose-500"
          }`}
          aria-hidden="true"
        />
        DB: {isLoading ? "..." : dbOk ? "OK" : "Down"}
      </span>
    </footer>
  );
}

import { QueryClient } from "@tanstack/react-query";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;
export const STUDY_SUMMARY_QUERY_KEY = ["study", "summary"] as const;

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 30_000,
      },
    },
  });
}

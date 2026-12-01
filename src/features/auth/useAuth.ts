import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError } from "../../api/client";
import {
  fetchMe,
  login,
  logout,
  register,
  updatePreferences,
  type UpdatePreferencesPayload,
} from "../../api/endpoints";
import type { AuthPayload } from "../../api/types";
import { AUTH_ME_QUERY_KEY, STUDY_SUMMARY_QUERY_KEY } from "../../lib/queryClient";
import { applyDarkClass } from "../../lib/theme";

async function fetchAuthMeOrNull(): Promise<AuthPayload | null> {
  try {
    return await fetchMe();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export function useAuth() {
  const query = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: fetchAuthMeOrNull,
  });

  const user = query.data?.user ?? null;

  useEffect(() => {
    if (user?.preferences) {
      applyDarkClass(user.preferences.dark_mode);
    }
  }, [user?.preferences]);

  return {
    auth: query.data ?? null,
    user,
    streak: query.data?.streak ?? null,
    isAuthenticated: Boolean(user),
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, data);
      applyDarkClass(data.user.preferences.dark_mode);
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: register,
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, data);
      applyDarkClass(data.user.preferences.dark_mode);
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
    },
  });
}

export function useUpdatePreferencesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdatePreferencesPayload) => updatePreferences(payload),
    onSuccess: ({ preferences }) => {
      applyDarkClass(preferences.dark_mode);
      queryClient.setQueryData<AuthPayload | null>(AUTH_ME_QUERY_KEY, (prev) =>
        prev ? { ...prev, user: { ...prev.user, preferences } } : prev,
      );
    },
  });
}

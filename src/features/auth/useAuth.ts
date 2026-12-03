import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError, getCookie } from "../../api/client";
import {
  fetchDeviceStatus,
  fetchMe,
  forgetSavedDevice,
  login,
  loginWithSavedDevice,
  logout,
  register,
  updateDevicePersistence,
  updatePreferences,
  updateProfile,
  type UpdatePreferencesPayload,
  type UpdateProfilePayload,
} from "../../api/endpoints";
import type { AuthPayload, DeviceStatusResponse } from "../../api/types";
import { AUTH_ME_QUERY_KEY, STUDY_SUMMARY_QUERY_KEY } from "../../lib/queryClient";
import { applyDarkClass } from "../../lib/theme";

export const AUTH_DEVICE_QUERY_KEY = ["auth", "device"] as const;

export function hasSavedDeviceHintCookie(): boolean {
  return getCookie("lexi_device_hint") === "1";
}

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
    deviceSession: query.data?.device_session ?? null,
    isAuthenticated: Boolean(user),
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}

export function useDeviceStatus(enabled = true) {
  const hasHint = hasSavedDeviceHintCookie();
  return useQuery<DeviceStatusResponse>({
    queryKey: AUTH_DEVICE_QUERY_KEY,
    queryFn: async () => {
      try {
        return await fetchDeviceStatus();
      } catch {
        return { recognized: false };
      }
    },
    enabled: enabled && hasHint,
    retry: false,
    staleTime: 30_000,
  });
}

interface AuthTransitionOptions {
  onBeforeCommit?: (data: AuthPayload) => Promise<void> | void;
}

export function useLoginMutation(options?: AuthTransitionOptions) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      email: string;
      password: string;
      remember_me?: boolean;
      save_member_details?: boolean;
    }) => {
      const data = await login(payload);
      await options?.onBeforeCommit?.(data);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, data);
      void queryClient.invalidateQueries({ queryKey: AUTH_DEVICE_QUERY_KEY });
      applyDarkClass(data.user.preferences.dark_mode);
    },
  });
}

export function useDeviceLoginMutation(options?: AuthTransitionOptions) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload?: { keep_signed_in?: boolean }) => {
      const data = await loginWithSavedDevice(payload);
      await options?.onBeforeCommit?.(data);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, data);
      void queryClient.invalidateQueries({ queryKey: AUTH_DEVICE_QUERY_KEY });
      applyDarkClass(data.user.preferences.dark_mode);
    },
  });
}

export function useDeviceRememberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { keep_signed_in: boolean; save_member_details?: boolean }) =>
      updateDevicePersistence(payload),
    onSuccess: ({ device_session }) => {
      queryClient.setQueryData<AuthPayload | null>(AUTH_ME_QUERY_KEY, (prev) =>
        prev ? { ...prev, device_session } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: AUTH_DEVICE_QUERY_KEY });
    },
  });
}

export function useForgetDeviceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: forgetSavedDevice,
    onSuccess: () => {
      queryClient.setQueryData<DeviceStatusResponse>(AUTH_DEVICE_QUERY_KEY, {
        recognized: false,
      });
      queryClient.setQueryData<AuthPayload | null>(AUTH_ME_QUERY_KEY, (prev) =>
        prev && prev.device_session
          ? {
              ...prev,
              device_session: {
                ...prev.device_session,
                is_device_remembered: false,
                quick_sign_in_saved: false,
              },
            }
          : prev,
      );
    },
  });
}

export function useRegisterMutation(options?: AuthTransitionOptions) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { email: string; password: string; name?: string }) => {
      const data = await register(payload);
      await options?.onBeforeCommit?.(data);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, data);
      applyDarkClass(data.user.preferences.dark_mode);
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload?: { forget_device?: boolean }) => logout(payload),
    onSuccess: (_res, variables) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
      if (variables?.forget_device) {
        queryClient.setQueryData<DeviceStatusResponse>(AUTH_DEVICE_QUERY_KEY, {
          recognized: false,
        });
      } else {
        void queryClient.invalidateQueries({ queryKey: AUTH_DEVICE_QUERY_KEY });
      }
    },
  });
}

export function useUpdatePreferencesMutation(options?: AuthTransitionOptions) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdatePreferencesPayload) => {
      const res = await updatePreferences(payload);
      if (payload.onboarding_completed) {
        const currentAuth = queryClient.getQueryData<AuthPayload | null>(AUTH_ME_QUERY_KEY);
        if (currentAuth) {
          await options?.onBeforeCommit?.({
            ...currentAuth,
            user: { ...currentAuth.user, preferences: res.preferences },
          });
        }
      }
      return res;
    },
    onSuccess: ({ preferences }) => {
      applyDarkClass(preferences.dark_mode);
      queryClient.setQueryData<AuthPayload | null>(AUTH_ME_QUERY_KEY, (prev) =>
        prev ? { ...prev, user: { ...prev.user, preferences } } : prev,
      );
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) => updateProfile(payload),
    onSuccess: (data) => {
      queryClient.setQueryData<AuthPayload | null>(AUTH_ME_QUERY_KEY, () => ({
        user: data.user,
        streak: data.streak,
      }));
      void queryClient.invalidateQueries({ queryKey: ["practice", "home"] });
      void queryClient.invalidateQueries({ queryKey: ["study"] });
    },
  });
}

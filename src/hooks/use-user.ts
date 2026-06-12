import { useQuery } from "@tanstack/react-query";
import { fetchBoundAddresses, fetchUserOpenSettings, fetchUserSettings } from "@/lib/api/user";
import { getStoredHeader } from "@/lib/auth/token";

export function useUserOpenSettings() {
  return useQuery({ queryKey: ["user-open-settings"], queryFn: fetchUserOpenSettings });
}

export function useUserSettings(enabled = Boolean(getStoredHeader("user"))) {
  return useQuery({ queryKey: ["user-settings"], queryFn: fetchUserSettings, enabled, retry: false });
}

export function useBoundAddresses(enabled = Boolean(getStoredHeader("user"))) {
  return useQuery({ queryKey: ["user", "bound-addresses"], queryFn: fetchBoundAddresses, enabled, retry: false });
}

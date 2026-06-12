import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createAddress, fetchAddressSettings, fetchOpenSettings } from "@/lib/api/address";
import { getStoredToken, setStoredToken } from "@/lib/auth/token";
import { useUserStore } from "@/stores/user-store";

export function useOpenSettings() {
  return useQuery({ queryKey: ["open-settings"], queryFn: fetchOpenSettings });
}

export function useAddressSettings(enabled = Boolean(getStoredToken())) {
  return useQuery({ queryKey: ["address-settings"], queryFn: fetchAddressSettings, retry: false, enabled });
}

export function useCreateAddress() {
  const queryClient = useQueryClient();
  const setAddressSession = useUserStore((state) => state.setAddressSession);
  return useMutation({
    mutationFn: createAddress,
    onSuccess: (data) => {
      setStoredToken(data.jwt);
      setAddressSession(data.address, data.jwt);
      queryClient.invalidateQueries({ queryKey: ["address-settings"] });
      queryClient.invalidateQueries({ queryKey: ["mails"] });
    },
  });
}

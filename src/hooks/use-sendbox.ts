import { useQuery } from "@tanstack/react-query";
import { fetchSendbox } from "@/lib/api/mail";
import { fetchAdminSendbox } from "@/lib/api/admin";
import { fetchBoundAddressJwt, fetchBoundAddresses } from "@/lib/api/user";
import { getStoredHeader, getStoredToken } from "@/lib/auth/token";
import type { SendboxResponse } from "@/types/mail";
import type { MailScope } from "@/hooks/use-mails";

async function fetchUserSendbox(limit: number, offset: number): Promise<SendboxResponse> {
  const bound = await fetchBoundAddresses();
  const addresses = bound.results || [];
  if (!addresses.length) return { results: [], count: 0 };

  const pages = await Promise.all(addresses.map(async (address) => {
    const credential = await fetchBoundAddressJwt(address.id);
    if (!credential.jwt) return { results: [], count: 0 } as SendboxResponse;
    return fetchSendbox(Math.max(limit + offset, limit), 0, credential.jwt);
  }));

  const results = pages
    .flatMap((page) => page.results || [])
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return { results: results.slice(offset, offset + limit), count: results.length };
}

async function fetchScopedSendbox(scope: MailScope, limit: number, offset: number) {
  if (scope === "admin") return fetchAdminSendbox(limit, offset, "");
  if (scope === "user") return fetchUserSendbox(limit, offset);
  return fetchSendbox(limit, offset);
}

function getDefaultScope(): MailScope {
  if (getStoredHeader("admin")) return "admin";
  if (getStoredHeader("user")) return "user";
  return "mailbox";
}

export function useSendbox(limit = 20, offset = 0, enabled = Boolean(getStoredToken()), scope: MailScope = getDefaultScope()) {
  return useQuery({
    queryKey: ["sendbox", scope, limit, offset],
    queryFn: async () => {
      const data = await fetchScopedSendbox(scope, limit, offset);
      return { mails: data.results || [], count: data.count || data.results?.length || 0 };
    },
    enabled,
  });
}

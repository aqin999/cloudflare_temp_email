import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { fetchMails } from "@/lib/api/mail";
import { fetchAdminMails } from "@/lib/api/admin";
import { fetchUserMails } from "@/lib/api/user";
import { getStoredHeader, getStoredToken } from "@/lib/auth/token";
import { summarizeMail } from "@/utils/mail-summary";

export type MailScope = "mailbox" | "user" | "admin";

function getDefaultScope(): MailScope {
  if (getStoredHeader("admin")) return "admin";
  if (getStoredHeader("user")) return "user";
  return "mailbox";
}

async function fetchScopedMails(scope: MailScope, limit: number, offset: number) {
  if (scope === "admin") return fetchAdminMails(limit, offset, "");
  if (scope === "user") return fetchUserMails(limit, offset);
  return fetchMails(limit, offset);
}

export function useMails(limit = 20, offset = 0, autoRefresh = false, enabled = Boolean(getStoredToken()), scope: MailScope = getDefaultScope()) {
  return useQuery({
    queryKey: ["mails", scope, limit, offset],
    queryFn: async () => {
      const data = await fetchScopedMails(scope, limit, offset);
      const mails = (data.results || []).map(summarizeMail);
      return { mails, count: data.count || mails.length };
    },
    enabled,
    refetchInterval: (query) => (enabled && autoRefresh && query.state.fetchStatus !== "fetching" ? 10_000 : false),
    refetchIntervalInBackground: false,
    staleTime: autoRefresh ? 8_000 : 30_000,
    placeholderData: (previousData) => previousData,
  });
}


export function useInfiniteMails(pageSize = 20, autoRefresh = false, enabled = Boolean(getStoredToken()), scope: MailScope = getDefaultScope()) {
  return useInfiniteQuery({
    queryKey: ["mails", "infinite", scope, pageSize],
    queryFn: async ({ pageParam = 0 }) => {
      const data = await fetchScopedMails(scope, pageSize, pageParam);
      const mails = (data.results || []).map(summarizeMail);
      return { mails, count: data.count || mails.length, offset: pageParam };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + pageSize;
      return nextOffset < lastPage.count ? nextOffset : undefined;
    },
    enabled,
    refetchInterval: (query) => (enabled && autoRefresh && query.state.fetchStatus !== "fetching" ? 10_000 : false),
    refetchIntervalInBackground: false,
    staleTime: autoRefresh ? 8_000 : 30_000,
    placeholderData: (previousData) => previousData,
  });
}

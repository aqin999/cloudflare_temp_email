"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { Check, CheckSquare, ChevronLeft, ChevronRight, Copy, Home, Inbox, Mail, MailCheck, MailPlus, Moon, MoreHorizontal, Plus, RefreshCw, Rows3, Rows4, Send, Settings, ShieldCheck, Square, Sun, Trash2, UserRound, X } from "lucide-react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { MailList } from "@/components/inbox/mail-list";
import { SentList } from "@/components/inbox/sent-list";
import { MailDetail } from "@/components/mail/mail-detail";
import { SentDetail } from "@/components/mail/sent-detail";
import { ComposePanel } from "@/components/compose/compose-panel";
import { AddressPanel } from "@/components/address/address-panel";
import { AttachmentPanel } from "@/components/attachment/attachment-panel";
import { AdminPanel } from "@/components/admin/admin-panel";
import { UserPanel } from "@/components/user/user-panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useInfiniteMails, useMails, type MailScope } from "@/hooks/use-mails";
import { useSendbox } from "@/hooks/use-sendbox";
import { useAddressSettings, useOpenSettings } from "@/hooks/use-address";
import { isMailRead, useMailboxStore } from "@/stores/mailbox-store";
import { useUserStore } from "@/stores/user-store";
import { getStoredHeader, getStoredToken } from "@/lib/auth/token";
import { deleteAdminMail, deleteAdminSendboxMail } from "@/lib/api/admin";
import { deleteUserMail, fetchBoundAddressJwt, fetchBoundAddresses } from "@/lib/api/user";
import { deleteMail, deleteSendboxMail } from "@/lib/api/mail";
import { cn } from "@/lib/utils";
import type { RawMail, SentMail } from "@/types/mail";

type View = "home" | "inbox" | "sent" | "compose" | "addresses" | "attachments" | "user" | "settings" | "admin";

const routeViewMap: Record<string, View> = {
  "/": "home",
  "/inbox": "inbox",
  "/send": "sent",
  "/compose": "compose",
  "/addresses": "addresses",
  "/attachments": "attachments",
  "/user": "user",
  "/settings": "settings",
  "/admin": "admin",
  "/admin/address": "admin",
  "/admin/new_address": "admin",
  "/admin/mails": "admin",
  "/admin/mails_unknow": "admin",
  "/admin/sendbox": "admin",
  "/admin/worker": "admin",
  "/admin/advanced": "admin",
};
const viewRouteMap: Record<View, string> = {
  home: "/",
  inbox: "/inbox",
  sent: "/send",
  compose: "/compose",
  addresses: "/addresses",
  attachments: "/attachments",
  user: "/user",
  settings: "/settings",
  admin: "/admin",
};
function normalizePath(pathname: string | null) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function getRouteView(pathname: string | null): View {
  return routeViewMap[normalizePath(pathname)] || "inbox";
}

const mobileNav: Array<{ key: View; label: string; icon: typeof Inbox }> = [
  { key: "home", label: "首页", icon: Home },
  { key: "inbox", label: "收件箱", icon: Inbox },
  { key: "compose", label: "写邮件", icon: Mail },
  { key: "addresses", label: "邮箱地址", icon: MailPlus },
];

export function MailApp() {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>(() => getRouteView(pathname));
  const [inboxPage, setInboxPage] = useState(1);
  const [sentPage, setSentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [showReader, setShowReader] = useState(false);
  const [selectedSentId, setSelectedSentId] = useState<number | null>(null);
  const [selectedInboxIds, setSelectedInboxIds] = useState<number[]>([]);
  const [selectedSentIds, setSelectedSentIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState("");
  const [pendingBulkAction, setPendingBulkAction] = useState<"inbox" | "sent" | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [hasUserToken, setHasUserToken] = useState(false);
  const [hasAdminToken, setHasAdminToken] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState("");
  const [lastRefreshAt, setLastRefreshAt] = useState("");
  const [addressCopied, setAddressCopied] = useState(false);
  const [filteredInboxCount, setFilteredInboxCount] = useState(0);
  const [filteredSentCount, setFilteredSentCount] = useState(0);
  const [commandOpen, setCommandOpen] = useState(false);
  const infiniteLoadRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();

  const { data: openSettings } = useOpenSettings();
  const { data: addressSettings, error: addressSettingsError, isFetching: addressSettingsFetching } = useAddressSettings(hasToken);
  const setAddressSession = useUserStore((state) => state.setAddressSession);
  const selectedId = useMailboxStore((state) => state.currentMailId);
  const setSelectedId = useMailboxStore((state) => state.setCurrentMailId);
  const darkMode = useMailboxStore((state) => state.darkMode);
  const toggleDarkMode = useMailboxStore((state) => state.toggleDarkMode);
  const autoRefresh = useMailboxStore((state) => state.autoRefresh);
  const notificationsEnabled = useMailboxStore((state) => state.notificationsEnabled);
  const listMode = useMailboxStore((state) => state.listMode);
  const listDensity = useMailboxStore((state) => state.listDensity);
  const setListMode = useMailboxStore((state) => state.setListMode);
  const setListDensity = useMailboxStore((state) => state.setListDensity);
  const markMailRead = useMailboxStore((state) => state.markMailRead);
  const markAllMailRead = useMailboxStore((state) => state.markAllMailRead);
  const readMailIds = useMailboxStore((state) => state.readMailIds);
  const unreadMailIds = useMailboxStore((state) => state.unreadMailIds);
  const readThroughMailId = useMailboxStore((state) => state.readThroughMailId);


  useEffect(() => {
    const nextView = getRouteView(pathname);
    setView((current) => (current === nextView ? current : nextView));
  }, [pathname]);

  useEffect(() => {
    const sync = () => {
      setHasToken(Boolean(getStoredToken()));
      setHasUserToken(Boolean(getStoredHeader("user")));
      setHasAdminToken(Boolean(getStoredHeader("admin")));
      setAuthReady(true);
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("mailbox-token-changed", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("admin-auth-changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("mailbox-token-changed", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("admin-auth-changed", sync);
    };
  }, []);

  const mailScope: MailScope = hasAdminToken ? "admin" : hasUserToken ? "user" : "mailbox";
  const canReadInbox = hasAdminToken || hasUserToken || hasToken;
  const currentAddress = addressSettings?.address || useUserStore.getState().address || "";
  const addressConnectionState = addressSettingsFetching ? "syncing" : addressSettingsError ? "error" : currentAddress ? "online" : "idle";
  const inboxOffset = (inboxPage - 1) * pageSize;
  const sentOffset = (sentPage - 1) * pageSize;
  const inboxQuery = useMails(pageSize, inboxOffset, autoRefresh, canReadInbox && listMode === "paged", mailScope);
  const infiniteInboxQuery = useInfiniteMails(pageSize, autoRefresh, canReadInbox && listMode === "infinite", mailScope);
  const sentQuery = useSendbox(pageSize, sentOffset, canReadInbox, mailScope);
  const infiniteMails = useMemo(() => infiniteInboxQuery.data?.pages.flatMap((page) => page.mails) || [], [infiniteInboxQuery.data]);
  const mails = useMemo(() => listMode === "infinite" ? infiniteMails : (inboxQuery.data?.mails || []), [inboxQuery.data?.mails, infiniteMails, listMode]);
  const sentMails = useMemo(() => sentQuery.data?.mails || [], [sentQuery.data?.mails]);
  const inboxTotal = listMode === "infinite" ? (infiniteInboxQuery.data?.pages[0]?.count || infiniteMails.length) : (inboxQuery.data?.count || 0);
  const sentTotal = sentQuery.data?.count || 0;
  const inboxFetching = listMode === "infinite" ? infiniteInboxQuery.isFetching : inboxQuery.isFetching;
  const inboxInitialLoading = listMode === "infinite" ? infiniteInboxQuery.isLoading : inboxQuery.isLoading;
  const inboxPageIds = useMemo(() => mails.map((mail) => mail.id), [mails]);
  const sentPageIds = useMemo(() => sentMails.map((mail) => mail.id), [sentMails]);
  const allInboxPageSelected = inboxPageIds.length > 0 && inboxPageIds.every((id) => selectedInboxIds.includes(id));
  const allSentPageSelected = sentPageIds.length > 0 && sentPageIds.every((id) => selectedSentIds.includes(id));
  const latestInboxId = inboxPageIds.length ? Math.max(...inboxPageIds) : null;
  const allInboxRead = latestInboxId !== null
    && readThroughMailId !== null
    && readThroughMailId >= latestInboxId
    && inboxPageIds.every((id) => isMailRead({ readMailIds, unreadMailIds, readThroughMailId }, id));

  useEffect(() => { document.documentElement.classList.toggle("dark", darkMode); }, [darkMode]);
  useEffect(() => { if (addressSettings?.address) setAddressSession(addressSettings.address, ""); }, [addressSettings?.address, setAddressSession]);
  useEffect(() => {
    if (view !== "inbox") return;
    if (mails.length && (!selectedId || !mails.some((mail) => mail.id === selectedId))) setSelectedId(mails[0].id);
    if (!mails.length && selectedId) setSelectedId(null);
  }, [mails, selectedId, setSelectedId, view]);
  useEffect(() => {
    if (!notificationsEnabled || typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return;
    const latest = mails[0];
    if (!latest) return;
    const key = `notified-mail-${latest.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    new Notification(latest.subject || "新邮件", { body: latest.source || latest.address || "收到一封新邮件", icon: "/logo.png" });
  }, [mails, notificationsEnabled]);
  useEffect(() => {
    if (view !== "sent") return;
    if (sentMails.length && (!selectedSentId || !sentMails.some((mail) => mail.id === selectedSentId))) setSelectedSentId(sentMails[0].id);
    if (!sentMails.length && selectedSentId) setSelectedSentId(null);
  }, [sentMails, selectedSentId, view]);
  useEffect(() => {
    setShowReader(false);
    setQuery("");
  }, [view]);
  useEffect(() => { setShowReader(false); }, [inboxPage, sentPage, pageSize]);
  useEffect(() => { setSelectedInboxIds([]); }, [inboxPage, pageSize, listMode, mailScope]);
  useEffect(() => { setSelectedSentIds([]); }, [sentPage, pageSize, mailScope]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = infiniteInboxQuery;
  useEffect(() => {
    if (listMode !== "infinite" || !infiniteLoadRef.current) return;
    const target = infiniteLoadRef.current;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
        void fetchNextPage();
      }
    }, { rootMargin: "260px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [listMode, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const isLoggedIn = hasToken || hasUserToken || hasAdminToken;

  useEffect(() => {
    if (!authReady) return;
    if (!isLoggedIn && view !== "home") router.replace("/");
  }, [authReady, isLoggedIn, router, view]);

  const selectedMailRaw = useMemo(() => mails.find((mail) => mail.id === selectedId) || null, [mails, selectedId]);
  const selectedMailIndex = useMemo(() => mails.findIndex((mail) => mail.id === selectedId), [mails, selectedId]);
  const previousMail = selectedMailIndex > 0 ? mails[selectedMailIndex - 1] : null;
  const nextMail = selectedMailIndex >= 0 && selectedMailIndex < mails.length - 1 ? mails[selectedMailIndex + 1] : null;
  const selectedMailQuery = useQuery({
    queryKey: ["mail-detail", mailScope, selectedMailRaw?.id, selectedMailRaw?.raw || selectedMailRaw?.message || ""],
    queryFn: async () => {
      const { parseMail } = await import("@/lib/mail-parser");
      return parseMail(selectedMailRaw!);
    },
    enabled: Boolean(selectedMailRaw),
    staleTime: 60_000,
  });
  const selectedMail = selectedMailQuery.data || null;
  const selectedSentMail = useMemo(() => sentMails.find((mail) => mail.id === selectedSentId) || null, [sentMails, selectedSentId]);
  const toggleInboxSelected = (id: number) => setSelectedInboxIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  const toggleSentSelected = (id: number) => setSelectedSentIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  const selectInboxPage = () => setSelectedInboxIds((prev) => Array.from(new Set([...prev, ...inboxPageIds])));
  const selectSentPage = () => setSelectedSentIds((prev) => Array.from(new Set([...prev, ...sentPageIds])));
  const deleteInboxByScope = async (id: number) => {
    if (mailScope === "admin") return deleteAdminMail(id);
    if (mailScope === "user") return deleteUserMail(id);
    return deleteMail(id);
  };
  const deleteSentByScope = async (mail: SentMail) => {
    if (mailScope === "admin") return deleteAdminSendboxMail(mail.id);
    if (mailScope === "user") {
      if (!mail.address) throw new Error("缺少发件地址，无法删除");
      const bound = await queryClient.fetchQuery({ queryKey: ["user", "bound-addresses-for-sendbox-delete"], queryFn: fetchBoundAddresses });
      const matched = bound.results?.find((item) => item.name === mail.address);
      if (!matched) throw new Error("该发件不属于当前用户绑定邮箱");
      const credential = await fetchBoundAddressJwt(matched.id);
      return deleteSendboxMail(mail.id, credential.jwt);
    }
    return deleteSendboxMail(mail.id);
  };
  const deleteSelectedInbox = async () => {
    if (!selectedInboxIds.length || bulkBusy) return;
    setPendingBulkAction(null);
    setBulkBusy(true);
    setBulkError("");
    try {
      const ids = [...selectedInboxIds];
      await Promise.all(ids.map((id) => deleteInboxByScope(id)));
      if (selectedId && ids.includes(selectedId)) {
        setSelectedId(null);
        setShowReader(false);
      }
      setSelectedInboxIds([]);
      await queryClient.invalidateQueries({ queryKey: ["mails"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "mails"] });
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : "批量删除失败");
    } finally {
      setBulkBusy(false);
    }
  };
  const deleteSelectedSent = async () => {
    if (!selectedSentIds.length || bulkBusy) return;
    setPendingBulkAction(null);
    setBulkBusy(true);
    setBulkError("");
    try {
      const ids = [...selectedSentIds];
      const targets = sentMails.filter((mail) => ids.includes(mail.id));
      await Promise.all(targets.map((mail) => deleteSentByScope(mail)));
      if (selectedSentId && ids.includes(selectedSentId)) {
        setSelectedSentId(null);
        setShowReader(false);
      }
      setSelectedSentIds([]);
      await queryClient.invalidateQueries({ queryKey: ["sendbox"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "sendbox"] });
    } catch (error) {
      setBulkError(error instanceof Error ? error.message : "批量删除失败");
    } finally {
      setBulkBusy(false);
    }
  };

  const navigate = useCallback((nextView: View) => {
    const nextRoute = viewRouteMap[nextView];
    setView(nextView);
    if (normalizePath(pathname) !== nextRoute) {
      router.push(nextRoute);
    }
  }, [pathname, router]);
  const refresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshNote("刷新中...");
    const tokenExists = Boolean(getStoredToken());
    const userTokenExists = Boolean(getStoredHeader("user"));
    const adminTokenExists = Boolean(getStoredHeader("admin"));
    setHasToken(tokenExists);
    setHasUserToken(userTokenExists);
    setHasAdminToken(adminTokenExists);
    const startedAt = Date.now();
    try {
      await queryClient.invalidateQueries({ refetchType: "active" });
      setLastRefreshAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
      setRefreshNote("已刷新当前页面");
    } catch (error) {
      setRefreshNote(error instanceof Error ? `刷新失败：${error.message}` : "刷新失败");
    } finally {
      const remain = Math.max(0, 600 - (Date.now() - startedAt));
      setTimeout(() => setRefreshing(false), remain);
      setTimeout(() => setRefreshNote(""), 2200);
    }
  }, [refreshing, queryClient]);

  const copyCurrentAddress = useCallback(async () => {
    if (!currentAddress) return;
    try {
      await navigator.clipboard.writeText(currentAddress);
      setAddressCopied(true);
      window.setTimeout(() => setAddressCopied(false), 1800);
    } catch {
      setRefreshNote("复制失败，请手动选择邮箱地址");
      window.setTimeout(() => setRefreshNote(""), 2200);
    }
  }, [currentAddress]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select, [contenteditable='true']")) return;
      const key = event.key.toLowerCase();
      if (key === "c" && currentAddress && !window.getSelection()?.toString()) {
        event.preventDefault();
        void copyCurrentAddress();
      } else if (key === "r") {
        event.preventDefault();
        void refresh();
      } else if (key === "n") {
        event.preventDefault();
        navigate("compose");
      } else if (event.key === "/") {
        event.preventDefault();
        const searchInput = Array.from(document.querySelectorAll<HTMLInputElement>("input[aria-label='搜索邮件'], input[aria-label='搜索收件箱'], input[aria-label='搜索发件记录']")).find((input) => input.offsetParent !== null);
        searchInput?.focus();
      } else if (event.key === "Escape" && showReader) {
        setShowReader(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [copyCurrentAddress, currentAddress, navigate, refresh, showReader]);

  const content = () => {
    if (view === "home") return <Workspace><HomeWorkspace isLoggedIn={isLoggedIn} hasAdminToken={hasAdminToken} hasUserToken={hasUserToken} hasToken={hasToken} address={currentAddress} onNavigate={navigate} onOpenHome={() => router.push("/")} /></Workspace>;
    if (!authReady) return <Workspace><StateCard title="正在读取登录状态" description="正在同步本地邮箱凭据、普通用户和管理员状态..." icon="sync" /></Workspace>;
    if (!isLoggedIn) return <Workspace><StateCard title="请先登录" description="未登录时只能访问首页。请先登录普通用户账号，或创建、恢复一个邮箱地址。" action={<Button onClick={() => router.push("/")}>返回首页</Button>} /></Workspace>;
    if (view === "compose") return <Workspace><ComposePanel /></Workspace>;
    if (view === "addresses") return <Workspace><AddressPanel /></Workspace>;
    if (view === "attachments") return <Workspace><AttachmentPanel /></Workspace>;
    if (view === "admin") return <Workspace><AdminPanel /></Workspace>;
    if (view === "user") return <Workspace><UserPanel /></Workspace>;
    if (view === "settings") return <Workspace><SettingsPanel /></Workspace>;
    if (!canReadInbox) {
      return <MailboxSplit><section className="min-h-0 border-r bg-white dark:bg-slate-950"><ListHeader title={view === "sent" ? "发件箱" : "收件箱"} count={0} total={0} /><AuthHint onGoAddress={() => navigate("addresses")} /></section><section className="hidden min-h-0 lg:block"><EmptyReader /></section></MailboxSplit>;
    }
    if (view === "sent") {
      return (
        <MailboxSplit>
          <section className={cn("flex min-h-0 flex-col border-r bg-white dark:bg-slate-950", showReader && "hidden lg:flex")}>
            <div className="border-b p-3 sm:hidden"><input aria-label="搜索发件记录" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索发件记录" className="h-10 w-full rounded-xl border bg-slate-50 px-3 text-sm outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-slate-900" /></div>
            <ListHeader
              title={mailScope === "admin" ? "全部发件" : mailScope === "user" ? "我的发件" : "发件箱"}
              count={query ? filteredSentCount : sentMails.length}
              total={sentTotal}
              loading={sentQuery.isFetching}
              refreshedAt={view === "sent" ? lastRefreshAt : ""}
              hint={query ? `搜索到 ${filteredSentCount} 封发件记录` : undefined}
              right={<div className="flex items-center gap-1.5"><DensityButton density={listDensity} onToggle={() => setListDensity(listDensity === "compact" ? "comfortable" : "compact")} /><Button variant="default" size="sm" onClick={() => navigate("compose")}><Plus className="h-4 w-4" /> 新建邮件</Button></div>}
            />
            <BulkToolbar selected={selectedSentIds.length} totalOnPage={sentPageIds.length} allPageSelected={allSentPageSelected} busy={bulkBusy} onSelectPage={selectSentPage} onClear={() => setSelectedSentIds([])} onDelete={() => setPendingBulkAction("sent")} />
            {bulkError && <div className="px-3 pt-3"><ErrorBox message={bulkError} /></div>}
            {sentQuery.error ? <ErrorBox message={sentQuery.error.message} /> : (
              <>
                <div className="min-h-0 flex-1 overflow-hidden">
                  <SentList mails={sentMails} selectedId={selectedSentId} loading={sentQuery.isLoading} query={query} onFilteredCountChange={setFilteredSentCount} onFilteredSelectionChange={(mail) => { setSelectedSentId(mail?.id ?? null); if (!mail) setShowReader(false); }} selectable selectedIds={selectedSentIds} onToggleSelected={toggleSentSelected} onSelect={(mail: SentMail) => { setSelectedSentId(mail.id); setShowReader(true); }} />
                </div>
                <Pagination page={sentPage} pageSize={pageSize} total={sentTotal} onPageChange={setSentPage} onPageSizeChange={setPageSize} />
              </>
            )}
          </section>
          <section className={cn("min-h-0", !showReader && "hidden lg:block")}>
            <SentDetail mail={selectedSentMail} onBack={() => setShowReader(false)} onDelete={async () => { if (!selectedSentMail) return; return deleteSentByScope(selectedSentMail); }} onDeleted={() => { setSelectedSentId(null); setShowReader(false); }} />
          </section>
        </MailboxSplit>
      );
    }
    return (
      <MailboxSplit>
        <section className={cn("flex min-h-0 flex-col border-r bg-white dark:bg-slate-950", showReader && "hidden lg:flex")}>
          <div className="border-b p-3 sm:hidden"><input aria-label="搜索收件箱" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索当前页" className="h-10 w-full rounded-xl border bg-slate-50 px-3 text-sm outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-slate-900" /></div>
          <ListHeader
            title={mailScope === "admin" ? "全部邮件" : mailScope === "user" ? "我的邮箱" : "收件箱"}
            count={query ? filteredInboxCount : mails.length}
            total={inboxTotal}
            loading={inboxFetching}
            refreshedAt={view === "inbox" ? lastRefreshAt : ""}
            hint={query ? `搜索到 ${filteredInboxCount} 封邮件` : undefined}
            right={<div className="flex items-center gap-1.5"><DensityButton density={listDensity} onToggle={() => setListDensity(listDensity === "compact" ? "comfortable" : "compact")} /><Button variant="outline" size="sm" onClick={() => { setSelectedId(null); setInboxPage(1); setListMode(listMode === "paged" ? "infinite" : "paged"); }}>{listMode === "paged" ? "无限滚动" : "分页模式"}</Button></div>}
          />
          <BulkToolbar selected={selectedInboxIds.length} totalOnPage={inboxPageIds.length} allPageSelected={allInboxPageSelected} busy={bulkBusy} allRead={allInboxRead} onMarkAllRead={latestInboxId === null ? undefined : () => markAllMailRead(latestInboxId)} onSelectPage={selectInboxPage} onClear={() => setSelectedInboxIds([])} onDelete={() => setPendingBulkAction("inbox")} />
          {bulkError && <div className="px-3 pt-3"><ErrorBox message={bulkError} /></div>}
          {(listMode === "paged" && inboxQuery.error) ? <ErrorBox message={inboxQuery.error.message} /> : (listMode === "infinite" && infiniteInboxQuery.error) ? <ErrorBox message={infiniteInboxQuery.error.message} /> : (
            <div className="min-h-0 flex-1 overflow-hidden">
              <MailList mails={mails} selectedId={selectedId} loading={inboxInitialLoading} query={query} onFilteredCountChange={setFilteredInboxCount} onFilteredSelectionChange={(mail) => { setSelectedId(mail?.id ?? null); if (mail) markMailRead(mail.id); else setShowReader(false); }} selectable selectedIds={selectedInboxIds} onToggleSelected={toggleInboxSelected} onSelect={(mail: RawMail) => { markMailRead(mail.id); setSelectedId(mail.id); setShowReader(true); }} footer={listMode === "infinite" ? <div ref={infiniteLoadRef} className="p-4 text-center text-xs text-muted-foreground">{infiniteInboxQuery.isFetchingNextPage ? "加载更多..." : infiniteInboxQuery.hasNextPage ? "继续向下滚动加载更多" : "已经到底了"}</div> : null} />
            </div>
          )}
          {listMode === "paged" && <Pagination page={inboxPage} pageSize={pageSize} total={inboxTotal} onPageChange={setInboxPage} onPageSizeChange={setPageSize} />}
        </section>
        <section className={cn("min-h-0", !showReader && "hidden lg:block")}>
          {selectedMailRaw && selectedMailQuery.isLoading ? <PanelLoading title="正在解析邮件详情" /> : <MailDetail mail={selectedMail} onBack={() => setShowReader(false)} hasPrevious={Boolean(previousMail)} hasNext={Boolean(nextMail)} onPrevious={() => { if (!previousMail) return; markMailRead(previousMail.id); setSelectedId(previousMail.id); }} onNext={() => { if (!nextMail) return; markMailRead(nextMail.id); setSelectedId(nextMail.id); }} onCompose={(draft) => { localStorage.setItem("compose-draft", JSON.stringify(draft)); navigate("compose"); }} onDelete={(id) => deleteInboxByScope(id)} onDeleted={() => { setSelectedId(null); setShowReader(false); }} />}
        </section>
      </MailboxSplit>
    );
  };

  const viewTitle: Record<View, string> = { home: "工作台", inbox: "收件箱", sent: "发件箱", compose: "写邮件", addresses: "邮箱地址", attachments: "附件管理", user: "用户中心", settings: "偏好设置", admin: "管理后台" };
  const pageTitle = `${openSettings?.title || "自用自建邮箱"} · ${viewTitle[view]}`;

  return <div className="relative flex h-screen overflow-hidden bg-background text-foreground"><AppSidebar active={view} onNavigate={navigate} onCompose={() => navigate("compose")} /><div className="flex min-w-0 flex-1 flex-col pb-16 xl:pb-0"><TopBar title={pageTitle} query={query} onQueryChange={setQuery} onRefresh={refresh} refreshing={refreshing} refreshNote={refreshNote} onOpenCommand={() => setCommandOpen(true)} searchEnabled={view === "inbox" || view === "sent"} showRefresh={view !== "admin"} />{authReady && isLoggedIn && view !== "home" && view !== "admin" && <AddressCommandBar address={currentAddress} connectionState={addressConnectionState} copied={addressCopied} refreshing={refreshing} onCopy={copyCurrentAddress} onRefresh={refresh} onManage={() => navigate("addresses")} onCompose={() => navigate("compose")} />}{content()}</div>{refreshing && <RefreshOverlay note={refreshNote || "正在刷新当前页面..."} />}<BulkConfirmDialog open={pendingBulkAction !== null} title={pendingBulkAction === "sent" ? "批量删除发件" : "批量删除邮件"} description={pendingBulkAction === "sent" ? `确认删除选中的 ${selectedSentIds.length} 封发件记录？` : `确认删除选中的 ${selectedInboxIds.length} 封邮件？`} busy={bulkBusy} onOpenChange={(open) => !open && setPendingBulkAction(null)} onConfirm={() => pendingBulkAction === "sent" ? deleteSelectedSent() : deleteSelectedInbox()} /><CommandMenu open={commandOpen} onOpenChange={setCommandOpen} darkMode={darkMode} hasAdmin={hasAdminToken} onNavigate={navigate} onRefresh={refresh} onToggleDarkMode={toggleDarkMode} /><MobileNav active={view} onNavigate={navigate} loggedIn={authReady && isLoggedIn} hasAdmin={hasAdminToken} hasUser={hasUserToken} /></div>;
}

function AddressCommandBar({ address, connectionState, copied, refreshing, onCopy, onRefresh, onManage, onCompose }: { address: string; connectionState: "online" | "syncing" | "error" | "idle"; copied: boolean; refreshing: boolean; onCopy: () => void | Promise<void>; onRefresh: () => void | Promise<void>; onManage: () => void; onCompose: () => void }) {
  const status = connectionState === "online" ? { label: "连接正常", dot: "bg-emerald-500" } : connectionState === "syncing" ? { label: "正在同步", dot: "bg-amber-500 animate-pulse" } : connectionState === "error" ? { label: "连接异常", dot: "bg-red-500" } : { label: "未选择地址", dot: "bg-slate-400" };
  return (
    <div className="flex min-h-14 shrink-0 items-center gap-2 border-b bg-slate-50 px-3 py-2 dark:bg-slate-900/45 sm:px-4 lg:px-6">
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium text-muted-foreground">当前邮箱</div>
        <div className="mt-0.5 truncate font-mono text-sm font-semibold text-slate-950 dark:text-slate-50">{address || "尚未选择邮箱地址"}</div>
      </div>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label={status.label} title={status.label}><span className={cn("h-2 w-2 rounded-full", status.dot)} /><span className="hidden lg:inline">{status.label}</span></div>
      <Button variant="outline" size="sm" className="rounded-lg" disabled={!address} onClick={() => void onCopy()} aria-label="复制当前邮箱地址">{copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}<span className="hidden sm:inline">{copied ? "已复制" : "复制"}</span></Button>
      <Button variant="outline" size="icon" className="h-9 w-9 rounded-lg" disabled={refreshing} onClick={() => void onRefresh()} aria-label="刷新收件状态"><RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /></Button>
      <Button variant="outline" size="sm" className="hidden rounded-lg md:inline-flex" onClick={onManage}><MailPlus className="h-4 w-4" />管理地址</Button>
      <Button size="sm" className="hidden rounded-lg sm:inline-flex" onClick={onCompose}><Plus className="h-4 w-4" />写邮件</Button>
    </div>
  );
}

function CommandMenu({ open, onOpenChange, darkMode, hasAdmin, onNavigate, onRefresh, onToggleDarkMode }: { open: boolean; onOpenChange: (open: boolean) => void; darkMode: boolean; hasAdmin: boolean; onNavigate: (view: View) => void; onRefresh: () => void | Promise<void>; onToggleDarkMode: () => void }) {
  const actions = [
    { label: "打开收件箱", icon: Inbox, run: () => onNavigate("inbox") },
    { label: "写一封邮件", icon: Mail, run: () => onNavigate("compose") },
    { label: "管理邮箱地址", icon: MailPlus, run: () => onNavigate("addresses") },
    { label: "刷新当前页面", icon: RefreshCw, run: () => void onRefresh() },
    { label: "偏好设置", icon: Settings, run: () => onNavigate("settings") },
    { label: darkMode ? "切换到浅色模式" : "切换到深色模式", icon: darkMode ? Sun : Moon, run: onToggleDarkMode },
    ...(hasAdmin ? [{ label: "打开管理后台", icon: ShieldCheck, run: () => onNavigate("admin") }] : []),
  ];
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-md gap-0 overflow-hidden p-0"><DialogHeader className="border-b px-5 py-4"><DialogTitle>快速操作</DialogTitle><DialogDescription>跳转到常用页面，或执行当前工作台操作。</DialogDescription></DialogHeader><div className="grid gap-1 p-2">{actions.map((action) => { const Icon = action.icon; return <button key={action.label} type="button" onClick={() => { action.run(); onOpenChange(false); }} className="flex items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-slate-200 dark:hover:bg-slate-900"><span className="grid h-8 w-8 place-items-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300"><Icon className="h-4 w-4" /></span>{action.label}</button>; })}</div></DialogContent></Dialog>;
}

function BulkConfirmDialog({ open, title, description, busy, onOpenChange, onConfirm }: { open: boolean; title: string; description: string; busy?: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void | Promise<void> }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-slate-200 bg-white text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>取消</Button>
          <Button variant="destructive" disabled={busy} onClick={() => void onConfirm()}>{busy ? "处理中..." : "确认删除"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function PanelLoading({ title }: { title: string }) { return <div className="mx-auto max-w-xl rounded-3xl border bg-white p-8 text-center text-sm text-muted-foreground shadow-sm dark:bg-slate-950"><RefreshCw className="mx-auto mb-3 h-5 w-5 animate-spin text-emerald-600" />{title}...</div>; }
function BulkToolbar({ selected, totalOnPage, allPageSelected, busy, allRead = false, onMarkAllRead, onSelectPage, onClear, onDelete }: { selected: number; totalOnPage: number; allPageSelected: boolean; busy?: boolean; allRead?: boolean; onMarkAllRead?: () => void; onSelectPage: () => void; onClear: () => void; onDelete: () => void | Promise<void> }) {
  if (!selected) return <div className="flex min-h-12 items-center gap-1 border-b bg-white px-3 dark:bg-slate-950"><Button type="button" variant="ghost" size="sm" disabled={!totalOnPage || busy} onClick={onSelectPage}><Square className="h-4 w-4" />选择本页邮件</Button>{onMarkAllRead ? <Button type="button" variant="ghost" size="sm" className="ml-auto" disabled={!totalOnPage || busy || allRead} onClick={onMarkAllRead}><MailCheck className="h-4 w-4" />{allRead ? "全部已读" : "全部标为已读"}</Button> : <span className="ml-auto text-xs text-muted-foreground">选择邮件后可批量操作</span>}</div>;
  return <div className="border-b border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-900 dark:bg-emerald-950/25"><div className="flex flex-wrap items-center gap-2"><Badge className="rounded-md">已选择 {selected} 封</Badge><Button type="button" variant="outline" size="sm" disabled={!totalOnPage || busy} onClick={onSelectPage}>{allPageSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}{allPageSelected ? "本页已全选" : "全选本页"}</Button><Button type="button" variant="outline" size="sm" disabled={busy} onClick={onClear}><X className="h-4 w-4" />取消</Button><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void onDelete()} className="ml-auto border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/30"><Trash2 className="h-4 w-4" />{busy ? "处理中..." : "删除所选"}</Button></div></div>;
}
function RefreshOverlay({ note }: { note: string }) { return <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4"><div className="flex items-center gap-2 rounded-full border bg-white/95 px-4 py-2 text-sm font-medium text-slate-700 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 dark:text-slate-200"><RefreshCw className="h-4 w-4 animate-spin text-emerald-600" /><span>{note}</span></div></div>; }

function HomeWorkspace({ isLoggedIn, hasAdminToken, hasUserToken, hasToken, address, onNavigate, onOpenHome }: { isLoggedIn: boolean; hasAdminToken: boolean; hasUserToken: boolean; hasToken: boolean; address: string; onNavigate: (view: View) => void; onOpenHome: () => void }) {
  const actions = [
    { title: "查看收件箱", desc: hasAdminToken ? "查看全站收件记录" : hasUserToken ? "查看当前用户绑定邮箱" : "读取当前邮箱的新邮件", icon: Inbox, view: "inbox" as View, enabled: isLoggedIn },
    { title: "写一封邮件", desc: "使用当前邮箱发送纯文本或 HTML 邮件", icon: Mail, view: "compose" as View, enabled: isLoggedIn },
    { title: "管理邮箱地址", desc: "创建、恢复或切换邮箱凭据", icon: MailPlus, view: "addresses" as View, enabled: isLoggedIn },
    { title: "打开管理后台", desc: "管理 Worker、邮件、用户和系统配置", icon: ShieldCheck, view: "admin" as View, enabled: hasAdminToken },
  ];
  return <div className="mx-auto max-w-6xl space-y-6"><header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="text-2xl font-bold tracking-tight">邮箱工作台</h1><p className="mt-1 text-sm leading-6 text-muted-foreground">从当前状态继续处理邮件，不展示虚构统计和无关信息。</p></div><div className="flex gap-2"><Button onClick={() => onNavigate(isLoggedIn ? "inbox" : "addresses")}>{isLoggedIn ? "进入收件箱" : "获取邮箱地址"}</Button><Button variant="outline" onClick={onOpenHome}>账户登录</Button></div></header><section className="grid overflow-hidden rounded-xl border bg-white shadow-sm dark:bg-slate-950 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="p-5 sm:p-6"><div className="mb-4"><div className="text-sm font-semibold">快捷操作</div><div className="mt-1 text-xs text-muted-foreground">常用流程集中在这里，避免在多个卡片之间寻找入口。</div></div><div className="divide-y border-y">{actions.map((item) => { const Icon = item.icon; return <button key={item.title} type="button" disabled={!item.enabled} onClick={() => onNavigate(item.view)} className="group flex w-full items-center gap-4 py-4 text-left transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-slate-900/55"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-100 dark:bg-emerald-950/35 dark:text-emerald-300"><Icon className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block font-semibold">{item.title}</span><span className="mt-1 block text-sm text-muted-foreground">{item.desc}</span></span><ChevronRight className="h-4 w-4 shrink-0 text-slate-400" /></button>; })}</div></div><aside className="border-t bg-slate-50 p-5 dark:bg-slate-900/35 lg:border-l lg:border-t-0"><div className="text-sm font-semibold">当前状态</div><div className="mt-4 space-y-3 text-sm"><StatusLine label="管理员" active={hasAdminToken} /><StatusLine label="普通用户" active={hasUserToken} /><StatusLine label="邮箱凭据" active={hasToken} /></div><div className="mt-5 border-t pt-4"><div className="text-xs font-semibold text-muted-foreground">当前邮箱</div><div className="mt-2 break-all font-mono text-sm font-semibold">{address || "未绑定邮箱地址"}</div></div><div className="mt-5 rounded-lg border bg-white p-3 text-xs leading-5 text-muted-foreground dark:bg-slate-950">{isLoggedIn ? "登录状态有效，可以继续收信、发信或切换地址。" : "请先登录账号，或创建、恢复一个邮箱地址。"}</div></aside></section></div>;
}

function StatusLine({ label, active }: { label: string; active: boolean }) { return <div className="flex items-center justify-between"><span className="text-muted-foreground">{label}</span><Badge variant={active ? "default" : "secondary"}>{active ? "已登录" : "未登录"}</Badge></div>; }
function StateCard({ title, description, action, icon }: { title: string; description: string; action?: React.ReactNode; icon?: "sync" }) { return <div className="mx-auto max-w-xl rounded-3xl border bg-white p-8 text-center shadow-sm dark:bg-slate-950"><div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40">{icon === "sync" ? <RefreshCw className="h-5 w-5 animate-spin" /> : <UserRound className="h-5 w-5" />}</div><h2 className="text-xl font-bold">{title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>{action && <div className="mt-5">{action}</div>}</div>; }

function Workspace({ children }: { children: React.ReactNode }) { return <main className="min-h-0 flex-1 overflow-auto bg-slate-50 p-4 dark:bg-slate-950 sm:p-6">{children}</main>; }
function MailboxSplit({ children }: { children: React.ReactNode }) { return <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden bg-slate-50 dark:bg-slate-950 lg:grid-cols-[340px_minmax(0,1fr)] 2xl:grid-cols-[360px_minmax(0,1fr)]">{children}</div>; }
function ListHeader({ title, count, total, loading, right, refreshedAt, hint }: { title: string; count: number; total: number; loading?: boolean; right?: React.ReactNode; refreshedAt?: string; hint?: string }) { return <div className="min-h-[76px] shrink-0 border-b bg-white/95 px-3 py-2.5 text-sm font-semibold backdrop-blur dark:bg-slate-950/95"><div className="flex min-w-0 items-center justify-between gap-2"><div className="min-w-0 truncate">{title}</div><span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 dark:bg-slate-900 dark:text-slate-300">{count} / {total}</span></div><div className="mt-1.5 flex min-w-0 items-center justify-between gap-2"><div className="min-w-0 flex-1 truncate text-xs font-normal text-muted-foreground">{loading ? <span className="text-emerald-600">同步中...</span> : refreshedAt ? <span className="text-emerald-600">已刷新 {refreshedAt}</span> : hint ? <span className="text-emerald-700 dark:text-emerald-300">{hint}</span> : <span>支持紧凑模式和未读标识</span>}</div>{right && <div className="shrink-0">{right}</div>}</div></div>; }

function DensityButton({ density, onToggle }: { density: "comfortable" | "compact"; onToggle: () => void }) { const Icon = density === "compact" ? Rows4 : Rows3; return <Button variant="outline" size="sm" onClick={onToggle} title="切换列表密度"><Icon className="h-4 w-4" /><span className="hidden 2xl:inline">{density === "compact" ? "紧凑" : "舒适"}</span></Button>; }

function ErrorBox({ message }: { message: string }) { return <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{message}</div>; }
function EmptyReader() { return <div className="grid h-full place-items-center bg-slate-50/70 p-10 text-center text-sm text-muted-foreground dark:bg-slate-950/30"><div className="max-w-xs"><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white text-emerald-600 shadow-sm dark:bg-slate-900"><Mail className="h-5 w-5" /></div><div className="font-medium text-slate-700 dark:text-slate-200">请选择一封邮件查看</div><p className="mt-1 text-xs leading-5">左侧列表支持搜索、分页和未读状态，选择邮件后会在这里打开正文。</p></div></div>; }
function AuthHint({ onGoAddress }: { onGoAddress: () => void }) { return <div className="m-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><div className="flex items-center gap-2 font-semibold"><MailPlus className="h-4 w-4" />还没有邮箱凭据</div><p className="mt-2 leading-6">请先进入“邮箱地址”创建新邮箱，或粘贴已有 JWT 恢复邮箱。</p><Button className="mt-3" size="sm" onClick={onGoAddress}>去获取/恢复邮箱</Button></div>; }
function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void; onPageSizeChange: (size: number) => void }) { const start = total === 0 ? 0 : (page - 1) * pageSize + 1; const end = Math.min(page * pageSize, total); const hasPrev = page > 1; const hasNext = page * pageSize < total; return <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-t bg-white/95 px-3 text-xs text-muted-foreground backdrop-blur dark:bg-slate-950/95"><span className="whitespace-nowrap font-medium">{start}-{end} / {total}</span><div className="flex items-center gap-1.5"><select aria-label="每页数量" value={pageSize} onChange={(event) => { onPageSizeChange(Number(event.target.value)); onPageChange(1); }} className="h-8 rounded-lg border bg-transparent px-2 text-xs">{[10, 20, 50].map((size) => <option key={size} value={size}>{size} 条/页</option>)}</select><Button variant="outline" size="icon" aria-label="上一页" disabled={!hasPrev} onClick={() => onPageChange(Math.max(1, page - 1))}><ChevronLeft className="h-4 w-4" /></Button><Badge variant="secondary" className="h-8 rounded-lg px-2.5">{page}</Badge><Button variant="outline" size="icon" aria-label="下一页" disabled={!hasNext} onClick={() => onPageChange(page + 1)}><ChevronRight className="h-4 w-4" /></Button></div></div>; }
function MobileNav({ active, onNavigate, loggedIn, hasAdmin, hasUser }: { active: View; onNavigate: (view: View) => void; loggedIn: boolean; hasAdmin: boolean; hasUser: boolean }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const items = mobileNav.filter((item) => item.key === "home" || loggedIn);
  const moreItems = [
    { key: "sent" as View, label: "发件箱", icon: Send, show: loggedIn },
    { key: "attachments" as View, label: "附件管理", icon: Mail, show: loggedIn },
    { key: "user" as View, label: "用户中心", icon: UserRound, show: hasUser },
    { key: "settings" as View, label: "偏好设置", icon: Settings, show: loggedIn },
    { key: "admin" as View, label: "管理后台", icon: ShieldCheck, show: hasAdmin },
  ].filter((item) => item.show);
  const moreSelected = moreItems.some((item) => item.key === active);

  return <><nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-white px-1 py-1 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] dark:bg-slate-950 xl:hidden">{items.map((item) => { const Icon = item.icon; const selected = active === item.key; return <button key={item.key} type="button" onClick={() => { setMoreOpen(false); onNavigate(item.key); }} className={cn("flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-2 text-[10px] font-medium text-muted-foreground transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500", selected && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300")} aria-current={selected ? "page" : undefined}><Icon className="h-4 w-4" /><span className="truncate">{item.label}</span></button>; })}<button type="button" onClick={() => setMoreOpen((value) => !value)} className={cn("flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-2 text-[10px] font-medium text-muted-foreground transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500", (moreOpen || moreSelected) && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300")} aria-expanded={moreOpen} aria-label="更多导航"><MoreHorizontal className="h-4 w-4" /><span>更多</span></button></nav>{moreOpen && <div className="fixed inset-x-3 bottom-[4.6rem] z-50 overflow-hidden rounded-xl border bg-white p-2 shadow-2xl dark:bg-slate-950 xl:hidden"><div className="grid grid-cols-2 gap-1">{moreItems.map((item) => { const Icon = item.icon; const selected = active === item.key; return <button key={item.key} type="button" onClick={() => { setMoreOpen(false); onNavigate(item.key); }} className={cn("flex items-center gap-2 rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900", selected && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300")}><Icon className="h-4 w-4" />{item.label}</button>; })}</div></div>}</>;
}
function SettingsPanel() {
  const { data: openSettings } = useOpenSettings();
  const address = useUserStore((state) => state.address);
  const darkMode = useMailboxStore((state) => state.darkMode);
  const toggleDarkMode = useMailboxStore((state) => state.toggleDarkMode);
  const autoRefresh = useMailboxStore((state) => state.autoRefresh);
  const notificationsEnabled = useMailboxStore((state) => state.notificationsEnabled);
  const listMode = useMailboxStore((state) => state.listMode);
  const listDensity = useMailboxStore((state) => state.listDensity);
  const setListMode = useMailboxStore((state) => state.setListMode);
  const setListDensity = useMailboxStore((state) => state.setListDensity);
  const setNotificationsEnabled = useMailboxStore((state) => state.setNotificationsEnabled);
  const setAutoRefresh = useMailboxStore((state) => state.setAutoRefresh);
  const apiBase = process.env.NEXT_PUBLIC_API_BASE || (typeof window !== "undefined" ? window.location.origin : "");
  const cfDashboardUrl = "https://dash.cloudflare.com/";
  const requestNotification = async (next: boolean) => {
    if (next && "Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    setNotificationsEnabled(next);
  };
  return <div className="mx-auto max-w-5xl space-y-6"><header><h1 className="text-2xl font-bold tracking-tight">偏好设置</h1><p className="mt-1 text-sm leading-6 text-muted-foreground">调整当前浏览器的收件体验。这里的修改不会覆盖 Worker 后端配置。</p></header><section className="overflow-hidden rounded-xl border bg-white shadow-sm dark:bg-slate-950"><div className="border-b px-5 py-4"><h2 className="font-semibold">体验偏好</h2><p className="mt-1 text-xs text-muted-foreground">通知、主题和列表显示均保存在当前设备。</p></div><div className="divide-y"><SettingSwitch title="自动刷新收件箱" description="每 10 秒同步一次新邮件；关闭后仅在手动刷新时请求数据。" checked={autoRefresh} onCheckedChange={setAutoRefresh} /><SettingSwitch title="新邮件通知" description="允许浏览器在当前设备显示新邮件通知。" checked={notificationsEnabled} onCheckedChange={requestNotification} /><SettingSwitch title="深色模式" description="在浅色与深色工作台之间切换。" checked={darkMode} onCheckedChange={toggleDarkMode} /><SettingChoice title="收件箱加载方式" description="分页更稳定，无限滚动适合连续处理大量邮件。" value={listMode === "paged" ? "分页" : "无限滚动"} onClick={() => setListMode(listMode === "paged" ? "infinite" : "paged")} /><SettingChoice title="邮件列表密度" description="舒适模式显示摘要，紧凑模式显示更多邮件。" value={listDensity === "compact" ? "紧凑" : "舒适"} onClick={() => setListDensity(listDensity === "compact" ? "comfortable" : "compact")} /></div></section><section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="rounded-xl border bg-white p-5 shadow-sm dark:bg-slate-950"><h2 className="font-semibold">连接信息</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">确认当前邮箱和 Worker API，遇到连接问题时可从这里快速检查。</p><dl className="mt-5 divide-y border-y text-sm"><div className="grid gap-1 py-4 sm:grid-cols-[130px_minmax(0,1fr)]"><dt className="text-muted-foreground">当前邮箱</dt><dd className="break-all font-mono font-semibold">{address || "未登录"}</dd></div><div className="grid gap-1 py-4 sm:grid-cols-[130px_minmax(0,1fr)]"><dt className="text-muted-foreground">Worker API</dt><dd><a className="break-all font-mono text-emerald-700 underline underline-offset-4 dark:text-emerald-300" href={apiBase} target="_blank" rel="noreferrer noopener">{apiBase}</a></dd></div></dl><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" asChild><a href={apiBase} target="_blank" rel="noreferrer noopener">打开 Worker</a></Button><Button variant="outline" asChild><a href={cfDashboardUrl} target="_blank" rel="noreferrer noopener">Cloudflare 控制台</a></Button></div></div><aside className="rounded-xl border bg-slate-50 p-5 dark:bg-slate-900/35"><h2 className="font-semibold">诊断信息</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">仅在排查接口配置时展开查看公开响应。</p><details className="mt-4 overflow-hidden rounded-lg border bg-white dark:bg-slate-950"><summary className="cursor-pointer px-3 py-3 text-sm font-medium">查看公开配置</summary><pre className="max-h-[360px] overflow-auto border-t bg-slate-950 p-3 text-[11px] leading-5 text-slate-100">{JSON.stringify(openSettings || {}, null, 2)}</pre></details></aside></section></div>;
}
function SettingSwitch({ title, description, checked, onCheckedChange }: { title: string; description: string; checked: boolean; onCheckedChange: (value: boolean) => void | Promise<void> }) { return <div className="flex items-center justify-between gap-4 px-5 py-4"><div><div className="text-sm font-semibold">{title}</div><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div><Switch checked={checked} onCheckedChange={(value) => void onCheckedChange(value)} /></div>; }
function SettingChoice({ title, description, value, onClick }: { title: string; description: string; value: string; onClick: () => void }) { return <div className="flex items-center justify-between gap-4 px-5 py-4"><div><div className="text-sm font-semibold">{title}</div><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div><Button variant="outline" size="sm" className="min-w-24" onClick={onClick}>{value}</Button></div>; }

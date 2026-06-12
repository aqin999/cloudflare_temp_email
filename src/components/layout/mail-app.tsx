"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { Activity, BarChart3, CheckSquare, ChevronLeft, ChevronRight, Home, Inbox, Mail, MailPlus, Plus, RefreshCw, Rows3, Rows4, Send, Settings, ShieldCheck, Square, Trash2, UserRound, X } from "lucide-react";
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useInfiniteMails, useMails, type MailScope } from "@/hooks/use-mails";
import { useSendbox } from "@/hooks/use-sendbox";
import { useAddressSettings, useOpenSettings } from "@/hooks/use-address";
import { useMailboxStore } from "@/stores/mailbox-store";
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
  { key: "inbox", label: "收件", icon: Inbox },
  { key: "sent", label: "发件", icon: Send },
  { key: "compose", label: "写信", icon: Mail },
  { key: "addresses", label: "地址", icon: UserRound },
  { key: "attachments", label: "附件", icon: Mail },
  { key: "user", label: "用户", icon: UserRound },
  { key: "settings", label: "设置", icon: Settings },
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
  const infiniteLoadRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();

  const { data: openSettings } = useOpenSettings();
  const { data: addressSettings } = useAddressSettings(hasToken);
  const setAddressSession = useUserStore((state) => state.setAddressSession);
  const selectedId = useMailboxStore((state) => state.currentMailId);
  const setSelectedId = useMailboxStore((state) => state.setCurrentMailId);
  const darkMode = useMailboxStore((state) => state.darkMode);
  const autoRefresh = useMailboxStore((state) => state.autoRefresh);
  const notificationsEnabled = useMailboxStore((state) => state.notificationsEnabled);
  const listMode = useMailboxStore((state) => state.listMode);
  const listDensity = useMailboxStore((state) => state.listDensity);
  const setListMode = useMailboxStore((state) => state.setListMode);
  const setListDensity = useMailboxStore((state) => state.setListDensity);
  const markMailRead = useMailboxStore((state) => state.markMailRead);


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
  const inboxBackgroundSync = inboxFetching && mails.length > 0;
  const inboxPageIds = useMemo(() => mails.map((mail) => mail.id), [mails]);
  const sentPageIds = useMemo(() => sentMails.map((mail) => mail.id), [sentMails]);
  const allInboxPageSelected = inboxPageIds.length > 0 && inboxPageIds.every((id) => selectedInboxIds.includes(id));
  const allSentPageSelected = sentPageIds.length > 0 && sentPageIds.every((id) => selectedSentIds.includes(id));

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
  useEffect(() => {
    if (listMode !== "infinite" || !infiniteLoadRef.current) return;
    const target = infiniteLoadRef.current;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && infiniteInboxQuery.hasNextPage && !infiniteInboxQuery.isFetchingNextPage) {
        void infiniteInboxQuery.fetchNextPage();
      }
    }, { rootMargin: "260px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [listMode, infiniteInboxQuery.hasNextPage, infiniteInboxQuery.isFetchingNextPage, infiniteInboxQuery.fetchNextPage]);

  const isLoggedIn = hasToken || hasUserToken || hasAdminToken;

  useEffect(() => {
    if (!authReady) return;
    if (!isLoggedIn && view !== "home") router.replace("/");
  }, [authReady, isLoggedIn, router, view]);

  const selectedMailRaw = useMemo(() => mails.find((mail) => mail.id === selectedId) || null, [mails, selectedId]);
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

  const navigate = (nextView: View) => {
    const nextRoute = viewRouteMap[nextView];
    setView(nextView);
    if (normalizePath(pathname) !== nextRoute) {
      router.push(nextRoute);
    }
  };
  const refresh = async () => {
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
      await queryClient.invalidateQueries();

      if (view === "inbox") {
        if (listMode === "infinite") await infiniteInboxQuery.refetch();
        else await inboxQuery.refetch();
      } else if (view === "sent") {
        await sentQuery.refetch();
      }

      await queryClient.refetchQueries({ type: "active" });
      setLastRefreshAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
      setRefreshNote("已刷新当前页面");
    } catch (error) {
      setRefreshNote(error instanceof Error ? `刷新失败：${error.message}` : "刷新失败");
    } finally {
      const remain = Math.max(0, 600 - (Date.now() - startedAt));
      setTimeout(() => setRefreshing(false), remain);
      setTimeout(() => setRefreshNote(""), 2200);
    }
  };

  const content = () => {
    if (view === "home") return <Workspace><HomeWorkspace isLoggedIn={isLoggedIn} hasAdminToken={hasAdminToken} hasUserToken={hasUserToken} hasToken={hasToken} address={currentAddress} onNavigate={navigate} onOpenHome={() => router.push("/")} /></Workspace>;
    if (!authReady) return <Workspace><StateCard title="正在读取登录状态" description="正在同步本地邮箱凭据、普通用户和管理员状态..." icon="sync" /></Workspace>;
    if (!isLoggedIn) return <Workspace><StateCard title="请先登录" description="未登录时只能访问首页。请在首页登录普通用户，或点击 LOGO 5 次进入管理员登录。" action={<Button onClick={() => router.push("/")}>返回首页</Button>} /></Workspace>;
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
            <ListHeader
              title={mailScope === "admin" ? "全部发件" : mailScope === "user" ? "我的发件" : "发件箱"}
              count={sentMails.length}
              total={sentTotal}
              loading={sentQuery.isFetching}
              refreshedAt={view === "sent" ? lastRefreshAt : ""}
              right={<div className="flex items-center gap-1.5"><DensityButton density={listDensity} onToggle={() => setListDensity(listDensity === "compact" ? "comfortable" : "compact")} /><Button variant="default" size="sm" onClick={() => navigate("compose")}><Plus className="h-4 w-4" /> 新建邮件</Button></div>}
            />
            <BulkToolbar selected={selectedSentIds.length} totalOnPage={sentPageIds.length} allPageSelected={allSentPageSelected} busy={bulkBusy} onSelectPage={selectSentPage} onClear={() => setSelectedSentIds([])} onDelete={() => setPendingBulkAction("sent")} />
            {bulkError && <div className="px-3 pt-3"><ErrorBox message={bulkError} /></div>}
            {sentQuery.error ? <ErrorBox message={sentQuery.error.message} /> : (
              <>
                <div className="min-h-0 flex-1 overflow-hidden">
                  <SentList mails={sentMails} selectedId={selectedSentId} loading={sentQuery.isLoading} selectable selectedIds={selectedSentIds} onToggleSelected={toggleSentSelected} onSelect={(mail: SentMail) => { setSelectedSentId(mail.id); setShowReader(true); }} />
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
          <div className="border-b p-3 sm:hidden"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索当前页" className="h-10 w-full rounded-xl border bg-slate-50 px-3 text-sm outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-slate-900" /></div>
          <ListHeader
            title={mailScope === "admin" ? "全部邮件" : mailScope === "user" ? "我的邮箱" : "收件箱"}
            count={mails.length}
            total={inboxTotal}
            loading={inboxInitialLoading}
            refreshedAt={view === "inbox" ? lastRefreshAt : ""}
            right={<div className="flex items-center gap-1.5">{inboxBackgroundSync && <span className="hidden rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 sm:inline">后台同步</span>}<DensityButton density={listDensity} onToggle={() => setListDensity(listDensity === "compact" ? "comfortable" : "compact")} /><Button variant="outline" size="sm" onClick={() => { setSelectedId(null); setInboxPage(1); setListMode(listMode === "paged" ? "infinite" : "paged"); }}>{listMode === "paged" ? "无限滚动" : "分页模式"}</Button></div>}
          />
          <BulkToolbar selected={selectedInboxIds.length} totalOnPage={inboxPageIds.length} allPageSelected={allInboxPageSelected} busy={bulkBusy} onSelectPage={selectInboxPage} onClear={() => setSelectedInboxIds([])} onDelete={() => setPendingBulkAction("inbox")} />
          {bulkError && <div className="px-3 pt-3"><ErrorBox message={bulkError} /></div>}
          {(listMode === "paged" && inboxQuery.error) ? <ErrorBox message={inboxQuery.error.message} /> : (listMode === "infinite" && infiniteInboxQuery.error) ? <ErrorBox message={infiniteInboxQuery.error.message} /> : (
            <div className="min-h-0 flex-1 overflow-hidden">
              <MailList mails={mails} selectedId={selectedId} loading={inboxInitialLoading} query={query} selectable selectedIds={selectedInboxIds} onToggleSelected={toggleInboxSelected} onSelect={(mail: RawMail) => { markMailRead(mail.id); setSelectedId(mail.id); setShowReader(true); }} footer={listMode === "infinite" ? <div ref={infiniteLoadRef} className="p-4 text-center text-xs text-muted-foreground">{infiniteInboxQuery.isFetchingNextPage ? "加载更多..." : infiniteInboxQuery.hasNextPage ? "继续向下滚动加载更多" : "已经到底了"}</div> : null} />
            </div>
          )}
          {listMode === "paged" && <Pagination page={inboxPage} pageSize={pageSize} total={inboxTotal} onPageChange={setInboxPage} onPageSizeChange={setPageSize} />}
        </section>
        <section className={cn("min-h-0", !showReader && "hidden lg:block")}>
          {selectedMailRaw && selectedMailQuery.isLoading ? <PanelLoading title="正在解析邮件详情" /> : <MailDetail mail={selectedMail} onBack={() => setShowReader(false)} onCompose={(draft) => { localStorage.setItem("compose-draft", JSON.stringify(draft)); navigate("compose"); }} onDelete={(id) => deleteInboxByScope(id)} onDeleted={() => { setSelectedId(null); setShowReader(false); }} />}
        </section>
      </MailboxSplit>
    );
  };

  return <div className="relative flex h-screen overflow-hidden bg-background text-foreground"><AppSidebar active={view} onNavigate={navigate} onCompose={() => navigate("compose")} /><div className="flex min-w-0 flex-1 flex-col pb-16 xl:pb-0"><TopBar title={openSettings?.title || "自用自建邮箱"} query={query} onQueryChange={setQuery} onRefresh={refresh} refreshing={refreshing} refreshNote={refreshNote} />{content()}</div>{refreshing && <RefreshOverlay note={refreshNote || "正在刷新当前页面..."} />}<BulkConfirmDialog open={pendingBulkAction !== null} title={pendingBulkAction === "sent" ? "批量删除发件" : "批量删除邮件"} description={pendingBulkAction === "sent" ? `确认删除选中的 ${selectedSentIds.length} 封发件记录？` : `确认删除选中的 ${selectedInboxIds.length} 封邮件？`} busy={bulkBusy} onOpenChange={(open) => !open && setPendingBulkAction(null)} onConfirm={() => pendingBulkAction === "sent" ? deleteSelectedSent() : deleteSelectedInbox()} /><MobileNav active={view} onNavigate={navigate} loggedIn={authReady && isLoggedIn} /></div>;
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
function BulkToolbar({ selected, totalOnPage, allPageSelected, busy, onSelectPage, onClear, onDelete }: { selected: number; totalOnPage: number; allPageSelected: boolean; busy?: boolean; onSelectPage: () => void; onClear: () => void; onDelete: () => void | Promise<void> }) {
  return <div className="border-b bg-slate-50/80 px-3 py-2 dark:bg-slate-900/35"><div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" size="sm" disabled={!totalOnPage || busy} onClick={onSelectPage}>{allPageSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}{allPageSelected ? "本页已全选" : "全选本页"}</Button><Button type="button" variant="outline" size="sm" disabled={!selected || busy} onClick={onClear}><X className="h-4 w-4" />取消全选</Button><Button type="button" variant="outline" size="sm" disabled={!selected || busy} onClick={() => void onDelete()} className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/30"><Trash2 className="h-4 w-4" />{busy ? "处理中..." : "批量删除"}</Button><Badge variant={selected ? "default" : "secondary"} className="ml-auto">已选择：{selected}</Badge></div></div>;
}
function RefreshOverlay({ note }: { note: string }) { return <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4"><div className="flex items-center gap-2 rounded-full border bg-white/95 px-4 py-2 text-sm font-medium text-slate-700 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 dark:text-slate-200"><RefreshCw className="h-4 w-4 animate-spin text-emerald-600" /><span>{note}</span></div></div>; }

function HomeWorkspace({ isLoggedIn, hasAdminToken, hasUserToken, hasToken, address, onNavigate, onOpenHome }: { isLoggedIn: boolean; hasAdminToken: boolean; hasUserToken: boolean; hasToken: boolean; address: string; onNavigate: (view: View) => void; onOpenHome: () => void }) {
  const cards = [
    { title: "收件箱", desc: hasAdminToken ? "管理员查看全部收件" : hasUserToken ? "查看当前用户绑定邮箱" : "查看当前邮箱邮件", icon: Inbox, action: "进入收件箱", view: "inbox" as View, enabled: isLoggedIn },
    { title: "发件箱", desc: hasAdminToken ? "管理员查看全部发件" : "查看已发送邮件", icon: Send, action: "查看发件", view: "sent" as View, enabled: isLoggedIn },
    { title: "邮箱地址", desc: "创建、恢复或切换邮箱凭据", icon: MailPlus, action: "管理地址", view: "addresses" as View, enabled: isLoggedIn },
    { title: "管理后台", desc: "Worker、用户、邮件和高级配置", icon: ShieldCheck, action: "进入后台", view: "admin" as View, enabled: hasAdminToken },
  ];
  const activity = [hasAdminToken ? "管理员已登录，可查看全站邮件和后台配置。" : "管理员未登录，后台入口已隐藏。", hasUserToken ? "普通用户已登录，可管理自己的绑定邮箱。" : "普通用户未登录，建议先登录账号。", hasToken ? `当前邮箱：${address || "已保存凭据"}` : "未检测到单邮箱凭据。"];
  return <div className="mx-auto max-w-6xl space-y-6"><div className="overflow-hidden rounded-3xl border bg-white shadow-sm dark:bg-slate-950"><div className="grid gap-6 p-6 lg:grid-cols-[1fr_360px]"><div><Badge variant="secondary" className="rounded-full">工作台</Badge><h1 className="mt-4 text-3xl font-black tracking-tight">欢迎使用自建邮箱控制台</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">这里汇总最常用流程：收件、发件、地址管理和后台配置。登录后会展示专属入口、最近状态和下一步建议。</p><div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => onNavigate(hasToken || hasUserToken || hasAdminToken ? "inbox" : "addresses")}>开始处理邮件</Button><Button variant="outline" onClick={onOpenHome}>打开登录首页</Button></div><div className="mt-5 grid gap-3 sm:grid-cols-3"><HomeMetric label="身份状态" value={hasAdminToken ? "管理员" : hasUserToken ? "普通用户" : hasToken ? "邮箱凭据" : "未登录"} /><HomeMetric label="可用入口" value={String(cards.filter((item) => item.enabled).length)} /><HomeMetric label="推荐操作" value={isLoggedIn ? "查看邮件" : "先登录"} /></div></div><div className="space-y-3 rounded-2xl border bg-slate-50 p-4 dark:bg-slate-900/50"><div className="flex items-center justify-between"><div className="text-sm font-semibold">当前身份</div><Activity className="h-4 w-4 text-emerald-600" /></div><div className="space-y-2 text-sm"><StatusLine label="管理员" active={hasAdminToken} /><StatusLine label="普通用户" active={hasUserToken} /><StatusLine label="邮箱凭据" active={hasToken} /></div><div className="break-all rounded-xl bg-white p-3 text-xs text-muted-foreground dark:bg-slate-950">{address || "当前未绑定具体邮箱"}</div><div className="rounded-xl border bg-white p-3 dark:bg-slate-950"><div className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground"><BarChart3 className="h-3.5 w-3.5" /> 邮件趋势预览</div><div className="flex h-16 items-end gap-1">{[34, 48, 28, 58, 42, 74, 62].map((height, index) => <span key={index} className="flex-1 rounded-t bg-emerald-500/70" style={{ height: `${height}%` }} />)}</div><div className="mt-2 text-xs text-muted-foreground">连接后可在 Dashboard 查看真实最近邮件和健康状态。</div></div></div></div></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{cards.map((item) => { const Icon = item.icon; return <Card key={item.title} className="border-slate-200/70 shadow-sm"><CardContent className="space-y-4 p-5"><div className="flex items-start justify-between"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40"><Icon className="h-5 w-5" /></div><Badge variant={item.enabled ? "default" : "secondary"}>{item.enabled ? "可用" : "需登录"}</Badge></div><div><div className="font-bold">{item.title}</div><p className="mt-1 text-sm leading-6 text-muted-foreground">{item.desc}</p></div><Button className="w-full" variant={item.enabled ? "default" : "outline"} disabled={!item.enabled} onClick={() => onNavigate(item.view)}>{item.action}</Button></CardContent></Card>; })}</div><Card className="border-slate-200/70 shadow-sm"><CardHeader><CardTitle className="text-base">最近操作建议</CardTitle><CardDescription>根据当前登录状态生成的下一步操作。</CardDescription></CardHeader><CardContent className="grid gap-2 md:grid-cols-3">{activity.map((item) => <div key={item} className="rounded-2xl border bg-slate-50 p-3 text-sm text-muted-foreground dark:bg-slate-900/40">{item}</div>)}</CardContent></Card></div>;
}
function HomeMetric({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border bg-white/70 p-3 dark:bg-slate-900/40"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-bold">{value}</div></div>; }

function StatusLine({ label, active }: { label: string; active: boolean }) { return <div className="flex items-center justify-between"><span className="text-muted-foreground">{label}</span><Badge variant={active ? "default" : "secondary"}>{active ? "已登录" : "未登录"}</Badge></div>; }
function StateCard({ title, description, action, icon }: { title: string; description: string; action?: React.ReactNode; icon?: "sync" }) { return <div className="mx-auto max-w-xl rounded-3xl border bg-white p-8 text-center shadow-sm dark:bg-slate-950"><div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40">{icon === "sync" ? <RefreshCw className="h-5 w-5 animate-spin" /> : <UserRound className="h-5 w-5" />}</div><h2 className="text-xl font-bold">{title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>{action && <div className="mt-5">{action}</div>}</div>; }

function Workspace({ children }: { children: React.ReactNode }) { return <main className="min-h-0 flex-1 overflow-auto bg-[linear-gradient(180deg,#f8fafc_0%,#eef2f7_100%)] p-4 dark:bg-slate-950 sm:p-6">{children}</main>; }
function MailboxSplit({ children }: { children: React.ReactNode }) { return <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden bg-slate-50 dark:bg-slate-950 lg:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[340px_minmax(0,1fr)]">{children}</div>; }
function ListHeader({ title, count, total, loading, right, refreshedAt }: { title: string; count: number; total: number; loading?: boolean; right?: React.ReactNode; refreshedAt?: string }) { return <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-white/95 px-4 text-sm font-semibold backdrop-blur dark:bg-slate-950/95"><div className="min-w-0"><div className="truncate">{title}</div><div className="mt-0.5 text-xs font-normal text-muted-foreground">{loading ? <span className="text-emerald-600">同步中...</span> : refreshedAt ? <span className="text-emerald-600">已刷新 {refreshedAt}</span> : <span>支持紧凑模式和未读标识</span>}</div></div><div className="flex shrink-0 items-center gap-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 dark:bg-slate-900 dark:text-slate-300">{count} / {total}</span>{right}</div></div>; }

function DensityButton({ density, onToggle }: { density: "comfortable" | "compact"; onToggle: () => void }) { const Icon = density === "compact" ? Rows4 : Rows3; return <Button variant="outline" size="sm" onClick={onToggle} title="切换列表密度"><Icon className="h-4 w-4" /><span className="hidden 2xl:inline">{density === "compact" ? "紧凑" : "舒适"}</span></Button>; }

function ErrorBox({ message }: { message: string }) { return <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{message}</div>; }
function EmptyReader() { return <div className="grid h-full place-items-center bg-slate-50/70 p-10 text-center text-sm text-muted-foreground dark:bg-slate-950/30"><div className="max-w-xs"><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white text-emerald-600 shadow-sm dark:bg-slate-900"><Mail className="h-5 w-5" /></div><div className="font-medium text-slate-700 dark:text-slate-200">请选择一封邮件查看</div><p className="mt-1 text-xs leading-5">左侧列表支持搜索、分页和未读状态，选择邮件后会在这里打开正文。</p></div></div>; }
function AuthHint({ onGoAddress }: { onGoAddress: () => void }) { return <div className="m-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><div className="flex items-center gap-2 font-semibold"><MailPlus className="h-4 w-4" />还没有邮箱凭据</div><p className="mt-2 leading-6">请先进入“邮箱地址”创建新邮箱，或粘贴已有 JWT 恢复邮箱。</p><Button className="mt-3" size="sm" onClick={onGoAddress}>去获取/恢复邮箱</Button></div>; }
function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void; onPageSizeChange: (size: number) => void }) { const start = total === 0 ? 0 : (page - 1) * pageSize + 1; const end = Math.min(page * pageSize, total); const hasPrev = page > 1; const hasNext = page * pageSize < total; return <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-t bg-white/95 px-3 text-xs text-muted-foreground backdrop-blur dark:bg-slate-950/95"><span className="whitespace-nowrap font-medium">{start}-{end} / {total}</span><div className="flex items-center gap-1.5"><select value={pageSize} onChange={(event) => { onPageSizeChange(Number(event.target.value)); onPageChange(1); }} className="h-8 rounded-lg border bg-transparent px-2 text-xs">{[10, 20, 50].map((size) => <option key={size} value={size}>{size} 条/页</option>)}</select><Button variant="outline" size="icon" disabled={!hasPrev} onClick={() => onPageChange(Math.max(1, page - 1))}><ChevronLeft className="h-4 w-4" /></Button><Badge variant="secondary" className="h-8 rounded-lg px-2.5">{page}</Badge><Button variant="outline" size="icon" disabled={!hasNext} onClick={() => onPageChange(page + 1)}><ChevronRight className="h-4 w-4" /></Button></div></div>; }
function MobileNav({ active, onNavigate, loggedIn }: { active: View; onNavigate: (view: View) => void; loggedIn: boolean }) { const items = mobileNav.filter((item) => item.key === "home" || loggedIn); return <nav className="fixed inset-x-0 bottom-0 z-40 grid border-t bg-white/95 px-1 py-1 shadow-lg backdrop-blur dark:bg-slate-950/95 xl:hidden" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>{items.map((item) => { const Icon = item.icon; const selected = active === item.key; return <button key={item.key} onClick={() => onNavigate(item.key)} className={cn("flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-[10px] font-medium text-muted-foreground transition", selected && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300")}><Icon className="h-4 w-4" /><span className="truncate">{item.label}</span></button>; })}</nav>; }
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
  return <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[380px_minmax(0,1fr)]"><Card className="overflow-hidden"><CardHeader><CardTitle>偏好设置</CardTitle><CardDescription>控制新版前端的本地体验，不会改动后端 Worker 配置。</CardDescription></CardHeader><CardContent className="space-y-4"><Alert variant="success"><AlertTitle>当前邮箱</AlertTitle><AlertDescription><span className="break-all">{address || "未登录"}</span></AlertDescription></Alert><SettingSwitch title="自动刷新收件箱" description="开启后每 10 秒自动同步；关闭后只通过右上角刷新按钮更新。" checked={autoRefresh} onCheckedChange={setAutoRefresh} /><SettingSwitch title="新邮件通知" description="浏览器通知仅在当前设备生效。" checked={notificationsEnabled} onCheckedChange={requestNotification} /><SettingSwitch title="深色模式" description="切换整个工作台的暗色显示。" checked={darkMode} onCheckedChange={toggleDarkMode} /><Separator /><div className="space-y-3 rounded-2xl border bg-slate-50 p-3 dark:bg-slate-900/50"><div className="flex items-center justify-between gap-3"><div><div className="text-sm font-semibold">收件箱列表模式</div><p className="mt-1 text-xs leading-5 text-muted-foreground">分页更稳定，无限滚动适合连续处理大量邮件。</p></div><Button variant="outline" size="sm" onClick={() => setListMode(listMode === "paged" ? "infinite" : "paged")}>{listMode === "paged" ? "分页" : "无限滚动"}</Button></div><div className="flex items-center justify-between gap-3"><div><div className="text-sm font-semibold">邮件列表密度</div><p className="mt-1 text-xs leading-5 text-muted-foreground">舒适模式显示摘要，紧凑模式适合快速浏览。</p></div><Button variant="outline" size="sm" onClick={() => setListDensity(listDensity === "compact" ? "comfortable" : "compact")}>{listDensity === "compact" ? "紧凑" : "舒适"}</Button></div></div></CardContent></Card><div className="space-y-5"><Card><CardHeader><CardTitle>Cloudflare 链接</CardTitle><CardDescription>当前新版前端连接的 Worker/API 地址与 CF 控制台入口。</CardDescription></CardHeader><CardContent className="space-y-3"><div className="rounded-2xl border bg-slate-50 p-3 text-sm dark:bg-slate-900/50"><div className="font-medium">Worker API 地址</div><a className="mt-1 block break-all text-emerald-700 underline underline-offset-4 dark:text-emerald-300" href={apiBase} target="_blank" rel="noreferrer">{apiBase}</a></div><div className="flex flex-wrap gap-2"><Button variant="outline" asChild><a href={apiBase} target="_blank" rel="noreferrer">打开 Worker</a></Button><Button variant="outline" asChild><a href={cfDashboardUrl} target="_blank" rel="noreferrer">打开 Cloudflare 控制台</a></Button></div></CardContent></Card><Card className="min-w-0"><CardHeader><CardTitle>公开配置</CardTitle><CardDescription>来自 /open_api/settings 的只读响应。</CardDescription></CardHeader><CardContent><pre className="max-h-[55vh] overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-5 text-slate-100 shadow-inner">{JSON.stringify(openSettings || {}, null, 2)}</pre></CardContent></Card></div></div>;
}
function SettingSwitch({ title, description, checked, onCheckedChange }: { title: string; description: string; checked: boolean; onCheckedChange: (value: boolean) => void | Promise<void> }) { return <div className="flex items-center justify-between gap-4 rounded-2xl border bg-white p-4 dark:bg-slate-950"><div><div className="text-sm font-semibold">{title}</div><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div><Switch checked={checked} onCheckedChange={(value) => void onCheckedChange(value)} /></div>; }

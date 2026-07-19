"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Ban, Bot, CheckSquare, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleAlert, Copy, Database, Eye, EyeOff, Globe2, Inbox, KeyRound, MailCheck, MailPlus, MessageCircle, MoreHorizontal, PanelRightOpen, Play, Radio, RefreshCw, Save, Search, Send, ServerCog, Settings, Shield, ShieldCheck, Square, Trash2, UserCog, Users, Wand2, Webhook, Wrench, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MailDetail } from "@/components/mail/mail-detail";
import { SentDetail } from "@/components/mail/sent-detail";
import { ActionToast, useActionToast } from "@/components/common/feedback";
import { useOpenSettings } from "@/hooks/use-address";
import { clearStoredHeader, getStoredHeader } from "@/lib/auth/token";
import { parseMail } from "@/lib/mail-parser";
import { cn } from "@/lib/utils";
import { formatDate } from "@/utils/format";
import { parseSentPayload } from "@/utils/sent-mail";
import { hashPassword } from "@/utils/password";
import type { AdminAddress, AdminUser } from "@/types/admin";
import type { RawMail, SentMail } from "@/types/mail";
import { summarizeMail } from "@/utils/mail-summary";
import { clearAdminAddressInbox, clearAdminAddressSent, createAdminAddress, createAdminUser, deleteAdminAddress, deleteAdminMail, deleteAdminSendboxMail, deleteAdminUser, fetchAdminAccountSettings, fetchAdminAddresses, fetchAdminAddressSenders, fetchAdminAiExtractSettings, fetchAdminAutoCleanup, fetchAdminDbVersion, fetchAdminIpBlacklistSettings, fetchAdminMails, fetchAdminMailWebhookSettings, fetchAdminOauth2Settings, fetchAdminRoleAddressConfig, fetchAdminSendbox, fetchAdminTelegramSettings, fetchAdminTelegramStatus, fetchAdminUnknownMails, fetchAdminUserRoles, fetchAdminUsers, fetchAdminUserSettings, fetchAdminWebhookSettings, fetchWorkerConfig, initializeAdminDb, initAdminTelegram, migrateAdminDb, resetAdminUserPassword, runAdminCleanup, saveAdminAccountSettings, saveAdminAiExtractSettings, saveAdminAutoCleanup, saveAdminIpBlacklistSettings, saveAdminMailWebhookSettings, saveAdminOauth2Settings, saveAdminRoleAddressConfig, saveAdminTelegramSettings, saveAdminUserSettings, saveAdminWebhookSettings, sendMailByAdmin, sendMailByAdminBinding, showAdminAddressCredential, testAdminMailWebhookSettings, updateAdminAddressSender, deleteAdminAddressSender, updateAdminUserRole } from "@/lib/api/admin";

import { AdminSectionFrame, AdminShell, useAdminAuthActions } from "@/components/admin/admin-shell";
import { Dashboard } from "@/components/admin/dashboard-panel";
import { adminTabRouteMap, getAdminTabFromPath } from "@/components/admin/admin-navigation";
import type { AdminTab, ComposeDraft } from "@/components/admin/admin-types";

export function AdminPanel() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginAdmin, clearSecret } = useAdminAuthActions();
  const [mailFilter, setMailFilter] = useState("");
  const [sendFilter, setSendFilter] = useState("");
  const [composeDraft, setComposeDraft] = useState<ComposeDraft | null>(null);
  const activeTab = getAdminTabFromPath(pathname);
  const routeAddress = searchParams.get("address") || "";

  const navigateAdminTab = (nextTab: AdminTab, address?: string) => {
    const base = adminTabRouteMap[nextTab];
    router.push(address ? `${base}?address=${encodeURIComponent(address)}` : base);
  };

  return (
    <AdminShell
      activeTab={activeTab}
      composeDraft={composeDraft}
      onLogin={loginAdmin}
      onClearSecret={clearSecret}
      renderLogin={(props) => <AdminHiddenLogin {...props} />}
      renderError={(message) => <ErrorBox message={message} />}
      renderComposeNotice={(draft, onClose) => <ComposeNotice draft={draft} onClose={onClose} />}
      onComposeNoticeClose={() => setComposeDraft(null)}
    >
      <AdminSectionFrame tab={activeTab}>
        {activeTab === "dashboard" && <Dashboard />}
        {activeTab === "addresses" && (
          <AddressManager
            onOpenMails={(address) => {
              setMailFilter(address);
              navigateAdminTab("mails", address);
            }}
            onOpenSendbox={(address) => {
              setSendFilter(address);
              navigateAdminTab("sendbox", address);
            }}
          />
        )}
        {activeTab === "create" && <CreateAddressPanel />}
        {activeTab === "mails" && <AdminMailsPanel key={`mails-${routeAddress || mailFilter || "all"}`} initialAddress={routeAddress || mailFilter} onCompose={setComposeDraft} />}
        {activeTab === "unknown" && <UnknownMailsPanel onCompose={setComposeDraft} />}
        {activeTab === "sendbox" && <AdminSendboxPanel key={`sendbox-${routeAddress || sendFilter || "all"}`} initialAddress={routeAddress || sendFilter} />}
        {activeTab === "worker" && <WorkerConfigPanel />}
        {activeTab === "advanced" && <AdvancedPanel />}
      </AdminSectionFrame>
    </AdminShell>
  );
}

function AdminHiddenLogin({ secret, onLogin, clearSecret }: { secret: string; onLogin: (value: string, customAuth?: string) => Promise<void>; clearSecret: () => void }) {
  return <AdminLogin secret={secret} onLogin={onLogin} clearSecret={clearSecret} />;
}

function AdminLogin({ secret, onLogin, clearSecret }: { secret: string; onLogin: (value: string, customAuth?: string) => Promise<void>; clearSecret: () => void }) {
  const [draft, setDraft] = useState(secret); const [customAuth, setCustomAuth] = useState(""); const [submitting, setSubmitting] = useState(false); const [error, setError] = useState("");
  useEffect(() => { setDraft(secret); setCustomAuth(secret ? getStoredHeader("custom") : ""); }, [secret]);
  const submit = async (event?: React.FormEvent) => { event?.preventDefault(); if (!draft.trim() || submitting) return; setSubmitting(true); setError(""); try { await onLogin(draft, customAuth); } catch (err) { setError(err instanceof Error ? err.message : "管理员登录失败"); } finally { setSubmitting(false); } };
  return <div className="mx-auto max-w-xl"><Card className="shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand-600" /> 管理员登录</CardTitle><CardDescription>请输入 Worker 中 ADMIN_PASSWORDS 配置的管理员密码。若 Worker 同时配置站点访问密码，请填写下方可选项。</CardDescription></CardHeader><CardContent><form className="space-y-4" onSubmit={submit}><Field label="管理员密码"><Input type="password" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="ADMIN_PASSWORDS / x-admin-auth" autoComplete="current-password" /></Field><Field label="站点访问密码（可选）"><Input type="password" value={customAuth} onChange={(e) => setCustomAuth(e.target.value)} placeholder="PASSWORDS / x-custom-auth，留空时复用管理员密码" autoComplete="current-password" /></Field>{error && <ErrorBox message={error} />}<div className="flex gap-2"><Button type="submit" className="flex-1" disabled={!draft.trim() || submitting}><KeyRound className="h-4 w-4" /> {submitting ? "正在进入..." : "进入管理后台"}</Button><Button type="button" variant="outline" onClick={() => { setDraft(""); setCustomAuth(""); setError(""); clearStoredHeader("custom"); clearSecret(); }}><Trash2 className="h-4 w-4" /> 清除</Button></div></form></CardContent></Card></div>;
}

function ConfirmButton({ title, description, children, onConfirm, variant = "destructive", size = "sm", className }: { title: string; description?: string; children: React.ReactNode; onConfirm: () => void; variant?: React.ComponentProps<typeof Button>["variant"]; size?: React.ComponentProps<typeof Button>["size"]; className?: string }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><Button type="button" variant={variant} size={size} className={className} disabled={className?.includes("pointer-events-none")} onClick={() => setOpen(true)}>{children}</Button><DialogContent className="max-w-md border-slate-200 bg-white text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description || "该操作执行后可能无法撤销，请确认。"}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>取消</Button><Button variant="destructive" onClick={() => { setOpen(false); onConfirm(); }}>确认执行</Button></DialogFooter></DialogContent></Dialog>;
}

function BatchActionBar({ selected, totalOnPage, allPageSelected, onSelectPage, onClear, actions }: { selected: number; totalOnPage: number; allPageSelected?: boolean; onSelectPage: () => void; onClear: () => void; actions?: React.ReactNode }) {
  if (!selected) {
    return <div className="flex min-h-11 items-center rounded-lg border bg-slate-50/60 px-2 dark:border-slate-800 dark:bg-slate-900/35"><Button type="button" variant="ghost" size="sm" disabled={!totalOnPage} onClick={onSelectPage}><Square className="h-4 w-4" />选择本页</Button><span className="ml-auto px-2 text-xs text-muted-foreground">本页 {totalOnPage} 项</span></div>;
  }
  return <div className="flex flex-wrap items-center gap-2 rounded-lg border border-brand-200 bg-brand-50/95 p-2 shadow-sm dark:border-brand-900 dark:bg-brand-950/90"><Badge className="rounded-md">已选择 {selected} 项</Badge><Button type="button" variant="outline" size="sm" disabled={!totalOnPage} onClick={onSelectPage}>{allPageSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}{allPageSelected ? "本页已全选" : "全选本页"}</Button><Button type="button" variant="outline" size="sm" onClick={onClear}><X className="h-4 w-4" />取消</Button><div className="ml-auto flex flex-wrap gap-2">{actions}</div></div>;
}

function AdminPanelHeader({ icon: Icon, title, description, count, countLabel, actions }: { icon: LucideIcon; title: string; description: string; count?: number; countLabel?: string; actions?: React.ReactNode }) {
  return (
    <CardHeader className="border-b p-5 dark:border-slate-800">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/35 dark:text-brand-300"><Icon className="size-[18px]" /></span>
          <div className="min-w-0">
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription className="mt-1 leading-5">{description}</CardDescription>
          </div>
        </div>
        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 lg:w-auto lg:justify-end">
          {count !== undefined && (
            <div className="ml-auto mr-1 min-w-20 border-r border-slate-200 pr-4 text-right dark:border-slate-800 lg:ml-0">
              <data value={count} className="block text-xl font-bold tabular-nums text-slate-950 dark:text-slate-50">{count.toLocaleString("zh-CN")}</data>
              <span className="block text-[11px] text-muted-foreground">{countLabel || "总数"}</span>
            </div>
          )}
          {actions}
        </div>
      </div>
    </CardHeader>
  );
}
function PromptButton({ title, description, placeholder, children, onConfirm }: { title: string; description?: string; placeholder?: string; children: React.ReactNode; onConfirm: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  return <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setValue(""); }}><Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>{children}</Button><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} type="password" autoFocus /><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>取消</Button><Button disabled={!value.trim()} onClick={() => { const next = value.trim(); setOpen(false); setValue(""); onConfirm(next); }}>确认</Button></DialogFooter></DialogContent></Dialog>;
}

export function AddressManager({ onOpenMails, onOpenSendbox }: { onOpenMails: (address: string) => void; onOpenSendbox: (address: string) => void }) {
  const queryClient = useQueryClient();
  const { toast, showToast, dismissToast } = useActionToast();
  const [query, setQuery] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [credential, setCredential] = useState<{ address: string; jwt: string } | null>(null);
  const [credentialCopied, setCredentialCopied] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [total, setTotal] = useState(0);
  const list = useQuery({ queryKey: ["admin", "addresses", page, pageSize, query], queryFn: () => fetchAdminAddresses(pageSize, (page - 1) * pageSize, query), retry: false });
  useEffect(() => {
    const nextCount = Number(list.data?.count ?? 0);
    if (page === 1 || nextCount > 0) setTotal(nextCount);
  }, [list.data?.count, page]);
  const rows = list.data?.results || [];
  const allPageSelected = rows.length > 0 && rows.every((row) => selectedIds.includes(row.id));
  const toggleSelected = (id: number) => setSelectedIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  const selectPage = () => setSelectedIds((prev) => Array.from(new Set([...prev, ...rows.map((row) => row.id)])));
  const clearSelection = () => setSelectedIds([]);
  const invalidateAddresses = async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "addresses"] }); };
  const del = useMutation({ mutationFn: deleteAdminAddress, onSuccess: invalidateAddresses });
  const clearInbox = useMutation({ mutationFn: clearAdminAddressInbox, onSuccess: invalidateAddresses });
  const clearSent = useMutation({ mutationFn: clearAdminAddressSent, onSuccess: invalidateAddresses });
  const batchDelete = useMutation({ mutationFn: async (ids: number[]) => { await Promise.all(ids.map((id) => deleteAdminAddress(id))); }, onSuccess: async () => { setSelectedIds([]); await invalidateAddresses(); } });
  const batchClearInbox = useMutation({ mutationFn: async (ids: number[]) => { await Promise.all(ids.map((id) => clearAdminAddressInbox(id))); }, onSuccess: invalidateAddresses });
  const batchClearSent = useMutation({ mutationFn: async (ids: number[]) => { await Promise.all(ids.map((id) => clearAdminAddressSent(id))); }, onSuccess: invalidateAddresses });
  const batchPending = batchDelete.isPending || batchClearInbox.isPending || batchClearSent.isPending;
  const credentialMutation = useMutation({
    mutationFn: async (row: AdminAddress) => ({ address: row.name, jwt: (await showAdminAddressCredential(row.id)).jwt }),
    onSuccess: (data) => { setCredential(data); setCredentialCopied(false); },
  });
  const applySearch = () => { setPage(1); setQuery(searchDraft.trim()); };
  const copyAddress = async (address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      showToast(`已复制 ${address}`);
    } catch {
      showToast("复制失败，请手动复制地址", "error");
    }
  };
  const actionError = credentialMutation.error || del.error || clearInbox.error || clearSent.error || batchDelete.error || batchClearInbox.error || batchClearSent.error;
  useEffect(() => { setSelectedIds([]); }, [page, pageSize, query]);
  return (
    <>
      <Card className="overflow-hidden rounded-lg shadow-none">
        <AdminPanelHeader
          icon={Database}
          title="邮箱地址管理"
          description="查询地址，并集中处理凭据、收件和发件记录。"
          count={total}
          countLabel="地址总数"
          actions={<Button asChild size="sm"><Link href="/admin/new_address"><MailPlus className="size-4" />创建邮箱</Link></Button>}
        />
        <CardContent className="p-0">
          <form className="flex flex-col gap-2 border-b bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-900/30 sm:flex-row" onSubmit={(event) => { event.preventDefault(); applySearch(); }}>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input aria-label="搜索邮箱地址" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="输入完整地址或关键字" className="bg-white px-9 dark:bg-slate-950" />
              {searchDraft && <button type="button" aria-label="清空邮箱地址搜索输入" title="清空输入" onClick={() => setSearchDraft("")} className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"><X className="size-3.5" /></button>}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="submit"><Search className="h-4 w-4" />查询</Button>
              {(query || searchDraft) && <Button type="button" variant="outline" onClick={() => { setSearchDraft(""); setQuery(""); setPage(1); }}>清除</Button>}
              <Button type="button" variant="outline" disabled={list.isFetching} onClick={() => void list.refetch()} aria-label="刷新邮箱地址列表">
                <RefreshCw className={cn("h-4 w-4", list.isFetching && "animate-spin")} />
                <span className="hidden sm:inline">刷新</span>
              </Button>
            </div>
          </form>
          {query && <div className="flex min-w-0 items-center gap-2 border-b px-3 py-2 text-xs text-muted-foreground dark:border-slate-800"><Badge variant="secondary" className="shrink-0 rounded-md">当前查询</Badge><span className="truncate">{query}</span><span className="ml-auto shrink-0">{total.toLocaleString("zh-CN")} 个地址</span></div>}
          <div className="border-b p-3 dark:border-slate-800">
            <BatchActionBar
              selected={selectedIds.length}
              totalOnPage={rows.length}
              allPageSelected={allPageSelected}
              onSelectPage={selectPage}
              onClear={clearSelection}
              actions={<>
                <ConfirmButton title="批量清空收件箱" description={`确认清空选中 ${selectedIds.length} 个地址的收件记录？`} onConfirm={() => batchClearInbox.mutate(selectedIds)} variant="outline" className="border-amber-200 text-amber-700 hover:bg-amber-50">清空收件</ConfirmButton>
                <ConfirmButton title="批量清空发件箱" description={`确认清空选中 ${selectedIds.length} 个地址的发件记录？`} onConfirm={() => batchClearSent.mutate(selectedIds)} variant="outline" className="border-amber-200 text-amber-700 hover:bg-amber-50">清空发件</ConfirmButton>
                <ConfirmButton title="批量删除邮箱地址" description={`确认删除选中的 ${selectedIds.length} 个邮箱地址？`} onConfirm={() => batchDelete.mutate(selectedIds)} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">删除地址</ConfirmButton>
              </>}
            />
          </div>
          {batchPending && <LoadingText text="正在执行批量操作..." />}
          {actionError && <div className="p-3"><ErrorBox message={actionError.message} /></div>}
          {list.isLoading ? <LoadingText text="正在加载邮箱地址..." /> : list.isError ? <div className="p-3"><ErrorBox message={list.error.message} /></div> : (
            <div>
              <div className="px-3 pt-3 sm:hidden"><TableScrollHint /></div>
              <div className="overflow-x-auto">
              <Table className="min-w-[820px]">
                <TableHeader className="bg-slate-50 dark:bg-slate-900/50">
                  <TableRow>
                    <TableHead className="w-12">
                      <button type="button" aria-label={allPageSelected ? "取消全选本页" : "全选本页"} className="grid h-8 w-8 place-items-center rounded-md border text-brand-600 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/30" onClick={allPageSelected ? clearSelection : selectPage}>
                        {allPageSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                      </button>
                    </TableHead>
                    <TableHead className="w-20">ID</TableHead>
                    <TableHead>邮箱地址</TableHead>
                    <TableHead className="w-20 text-center">收件</TableHead>
                    <TableHead className="w-20 text-center">发件</TableHead>
                    <TableHead className="w-32">来源</TableHead>
                    <TableHead className="w-32">更新时间</TableHead>
                    <TableHead className="w-16 text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const checked = selectedIds.includes(row.id);
                    return (
                      <TableRow key={row.id} className={checked ? "bg-brand-50/60 dark:bg-brand-950/20" : undefined}>
                        <TableCell><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={checked} onChange={() => toggleSelected(row.id)} aria-label={`选择 ${row.name}`} /></TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">#{row.id}</TableCell>
                        <TableCell>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium">{row.name}</span>
                            <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0 text-slate-400 hover:text-brand-700" aria-label={`复制邮箱地址 ${row.name}`} title="复制邮箱地址" onClick={() => void copyAddress(row.name)}><Copy className="size-3.5" /></Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <button type="button" aria-label={`查看 ${row.name} 的 ${row.mail_count || 0} 封收件`} className="inline-flex min-w-8 items-center justify-center rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold transition hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:bg-slate-900 dark:hover:bg-brand-950/35" onClick={() => onOpenMails(row.name)}>{row.mail_count || 0}</button>
                        </TableCell>
                        <TableCell className="text-center">
                          <button type="button" aria-label={`查看 ${row.name} 的 ${row.send_count || 0} 封发件`} className="inline-flex min-w-8 items-center justify-center rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold transition hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:bg-slate-900 dark:hover:bg-brand-950/35" onClick={() => onOpenSendbox(row.name)}>{row.send_count || 0}</button>
                        </TableCell>
                        <TableCell className="max-w-32 truncate text-muted-foreground">{row.source_meta || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(row.updated_at)}</TableCell>
                        <TableCell className="text-right">
                          <AddressRowActions
                            row={row}
                            onShowCredential={() => credentialMutation.mutate(row)}
                            onOpenMails={() => onOpenMails(row.name)}
                            onOpenSendbox={() => onOpenSendbox(row.name)}
                            onClearInbox={() => clearInbox.mutate(row.id)}
                            onClearSent={() => clearSent.mutate(row.id)}
                            onDelete={() => del.mutate(row.id)}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!rows.length && <TableRow><TableCell colSpan={8} className="h-32 text-center text-muted-foreground">{query ? "没有匹配的邮箱地址" : "暂无邮箱地址"}</TableCell></TableRow>}
                </TableBody>
              </Table>
              </div>
            </div>
          )}
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </CardContent>
      </Card>
      <Dialog open={Boolean(credential)} onOpenChange={(open) => { if (!open) { setCredential(null); setCredentialCopied(false); } }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>邮箱地址凭据</DialogTitle>
            <DialogDescription>{credential?.address}</DialogDescription>
          </DialogHeader>
          <pre className="max-h-64 overflow-auto rounded-lg bg-slate-950 p-4 text-xs leading-5 text-slate-100">{credential?.jwt}</pre>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCredential(null); setCredentialCopied(false); }}>关闭</Button>
            <Button onClick={async () => { if (!credential) return; await navigator.clipboard.writeText(credential.jwt); setCredentialCopied(true); }}><Copy className="h-4 w-4" />{credentialCopied ? "已复制" : "复制凭据"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ActionToast toast={toast} onDismiss={dismissToast} />
    </>
  );
}

type AddressRowAction = "clear-inbox" | "clear-sent" | "delete";

function AddressRowActions({ row, onShowCredential, onOpenMails, onOpenSendbox, onClearInbox, onClearSent, onDelete }: { row: AdminAddress; onShowCredential: () => void; onOpenMails: () => void; onOpenSendbox: () => void; onClearInbox: () => void; onClearSent: () => void; onDelete: () => void }) {
  const [pending, setPending] = useState<AddressRowAction | null>(null);
  const action = pending === "clear-inbox"
    ? { title: "清空收件记录", description: `确认清空 ${row.name} 的全部收件记录？`, confirm: onClearInbox, destructive: false }
    : pending === "clear-sent"
      ? { title: "清空发件记录", description: `确认清空 ${row.name} 的全部发件记录？`, confirm: onClearSent, destructive: false }
      : { title: "删除邮箱地址", description: `确认删除 ${row.name}？该操作无法撤销。`, confirm: onDelete, destructive: true };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`打开 ${row.name} 的操作菜单`}><MoreHorizontal className="h-4 w-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onShowCredential}><KeyRound className="h-4 w-4" />查看凭据</DropdownMenuItem>
          <DropdownMenuItem onSelect={onOpenMails}><MailCheck className="h-4 w-4" />查看收件</DropdownMenuItem>
          <DropdownMenuItem onSelect={onOpenSendbox}><Send className="h-4 w-4" />查看发件</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setPending("clear-inbox")}>清空收件记录</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setPending("clear-sent")}>清空发件记录</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:text-red-300 dark:focus:bg-red-950/30" onSelect={() => setPending("delete")}><Trash2 className="h-4 w-4" />删除地址</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{action.title}</DialogTitle><DialogDescription>{action.description}</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setPending(null)}>取消</Button><Button variant={action.destructive ? "destructive" : "default"} onClick={() => { setPending(null); action.confirm(); }}>确认执行</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function CreateAddressPanel() {
  const { data: openSettings, isLoading: settingsLoading, error: settingsError } = useOpenSettings();
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [result, setResult] = useState("");
  const [resultCopied, setResultCopied] = useState(false);
  const domains = openSettings?.domains || [];
  const activeDomain = domain || domains[0] || "";
  const mutation = useMutation({
    mutationFn: createAdminAddress,
    onSuccess: (data) => { setResult(data.address || JSON.stringify(data)); setResultCopied(false); },
  });
  const generateRandomName = () => {
    const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    const values = crypto.getRandomValues(new Uint32Array(8));
    setName(`inbox-${Array.from(values, (value) => alphabet[value % alphabet.length]).join("")}`);
    setResult("");
    setResultCopied(false);
  };
  const resetForm = () => {
    setName("");
    setDomain("");
    setResult("");
    setResultCopied(false);
    mutation.reset();
  };
  const fullAddressPreview = name.trim() && activeDomain ? `${name.trim()}@${activeDomain}` : "等待填写邮箱名称";

  return (
    <div className="w-full space-y-4">
      <Card className="overflow-hidden rounded-lg shadow-none">
        <AdminPanelHeader icon={MailPlus} title="创建邮箱地址" description="填写邮箱名称并选择可用域名。创建后可继续查看凭据、收件和发件记录。" count={domains.length} countLabel="可用域名" />
        <CardContent className="grid p-0 xl:grid-cols-[minmax(0,1.45fr)_minmax(360px,0.55fr)]">
          <form className="grid gap-5 p-5 md:grid-cols-2 xl:border-r dark:xl:border-slate-800" onSubmit={(event) => { event.preventDefault(); if (!name.trim() || !activeDomain || mutation.isPending) return; mutation.mutate({ name: name.trim(), domain: activeDomain, enablePrefix: true }); }}>
            <Field label="邮箱名称">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input aria-label="邮箱名称" value={name} onChange={(event) => { setName(event.target.value); setResult(""); }} placeholder="例如 support、notice、demo" autoComplete="off" />
                <Button type="button" variant="outline" className="shrink-0" onClick={generateRandomName}><Wand2 className="size-4" />随机名称</Button>
              </div>
            </Field>
            <Field label="邮箱域名">
              <Select value={activeDomain} onValueChange={(value) => { setDomain(value); setResult(""); }} disabled={settingsLoading || !domains.length}>
                <SelectTrigger aria-label="邮箱域名" className="rounded-lg bg-white dark:bg-slate-950"><SelectValue placeholder={settingsLoading ? "正在读取域名" : domains.length ? "选择域名" : "暂无可用域名"} /></SelectTrigger>
                <SelectContent className="z-[120]">
                  <SelectGroup>
                    <SelectLabel className="normal-case tracking-normal">可用邮箱域名</SelectLabel>
                    {domains.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            {!settingsLoading && !domains.length && !settingsError && <Alert className="md:col-span-2"><CircleAlert className="size-4" /><AlertTitle>暂无可用域名</AlertTitle><AlertDescription>请先在 Worker 配置中添加邮箱域名，再返回创建地址。</AlertDescription></Alert>}
            <div className="flex flex-col-reverse gap-2 md:col-span-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={resetForm} disabled={!name && !domain && !result}>重置</Button>
              <Button type="submit" className="sm:min-w-32" disabled={!name.trim() || !activeDomain || mutation.isPending}>
                <MailPlus className="h-4 w-4" />{mutation.isPending ? "创建中..." : "创建邮箱"}
              </Button>
            </div>
          </form>
          <aside className="border-t bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/35 xl:border-t-0">
            <div className="text-sm font-semibold">地址预览</div>
            <div className="mt-3 break-all rounded-lg border bg-white p-4 font-mono text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">{fullAddressPreview}</div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">请确认名称和域名无误。邮箱创建后可在地址管理页继续操作。</p>
          </aside>
        </CardContent>
      </Card>
      {result && <div role="status" className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><div className="font-semibold">邮箱创建成功</div><div className="mt-1 break-all font-mono text-xs">{result}</div></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" asChild><Link href="/admin/address"><Database className="size-4" />管理地址</Link></Button><Button variant="outline" size="sm" onClick={async () => { await navigator.clipboard.writeText(result); setResultCopied(true); }}><Copy className="h-4 w-4" />{resultCopied ? "已复制" : "复制地址"}</Button></div></div>}
      {settingsError && <ErrorBox message={settingsError.message} title="域名读取失败" />}
      {mutation.isError && <ErrorBox message={mutation.error.message} />}
    </div>
  );
}

export function AdminMailsPanel({ initialAddress = "", onCompose }: { initialAddress?: string; onCompose?: (draft: ComposeDraft) => void }) {
  const queryClient = useQueryClient(); const [address, setAddress] = useState(initialAddress.trim()); const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(20); const [selected, setSelected] = useState<RawMail | null>(null); const [total, setTotal] = useState(0);
  useEffect(() => { const next = initialAddress.trim(); setAddress(next); setPage(1); setSelected(null); void queryClient.invalidateQueries({ queryKey: ["admin", "mails"] }); }, [initialAddress, queryClient]);
  const mails = useQuery({ queryKey: ["admin", "mails", page, pageSize, address], queryFn: async () => { const data = await fetchAdminMails(pageSize, (page - 1) * pageSize, address.trim()); return { mails: (data.results || []).map(summarizeMail), count: data.count || 0 }; }, retry: false });
  useEffect(() => { if (page === 1 || Number(mails.data?.count || 0) > 0) setTotal(Number(mails.data?.count || 0)); }, [mails.data?.count, page]);
  const del = useMutation({ mutationFn: deleteAdminMail, onSuccess: () => { setSelected(null); queryClient.invalidateQueries({ queryKey: ["admin", "mails"] }); } });
  return <MailTable title="所有收件" description="按邮箱地址筛选并查看全站收件。" address={address} setAddress={setAddress} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize} data={mails.data?.mails || []} total={total} loading={mails.isLoading} fetching={mails.isFetching} error={mails.error?.message} selected={selected} setSelected={setSelected} refetch={() => mails.refetch()} onDelete={(id) => del.mutateAsync(id)} onCompose={onCompose} invalidateKey={["admin", "mails"]} />;
}
export function UnknownMailsPanel({ onCompose }: { onCompose?: (draft: ComposeDraft) => void }) {
  const queryClient = useQueryClient(); const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(20); const [selected, setSelected] = useState<RawMail | null>(null); const [total, setTotal] = useState(0);
  const mails = useQuery({ queryKey: ["admin", "unknown-mails", page, pageSize], queryFn: async () => { const data = await fetchAdminUnknownMails(pageSize, (page - 1) * pageSize); return { mails: (data.results || []).map(summarizeMail), count: data.count || 0 }; }, retry: false });
  useEffect(() => { if (page === 1 || Number(mails.data?.count || 0) > 0) setTotal(Number(mails.data?.count || 0)); }, [mails.data?.count, page]);
  const del = useMutation({ mutationFn: deleteAdminMail, onSuccess: () => { setSelected(null); queryClient.invalidateQueries({ queryKey: ["admin", "unknown-mails"] }); } });
  return <MailTable title="未知邮件" description="查看未匹配到已知地址的邮件。" page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize} data={mails.data?.mails || []} total={total} loading={mails.isLoading} fetching={mails.isFetching} error={mails.error?.message} selected={selected} setSelected={setSelected} refetch={() => mails.refetch()} onDelete={(id) => del.mutateAsync(id)} onCompose={onCompose} invalidateKey={["admin", "unknown-mails"]} />;
}
function MailTable(props: { title: string; description: string; address?: string; setAddress?: (v: string) => void; page: number; setPage: (v: number) => void; pageSize: number; setPageSize: (v: number) => void; data: RawMail[]; total: number; loading?: boolean; fetching?: boolean; error?: string; selected: RawMail | null; setSelected: (m: RawMail | null) => void; refetch: () => void; onDelete: (id: number) => Promise<unknown>; onCompose?: (draft: ComposeDraft) => void; invalidateKey: unknown[] }) {
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [addressDraft, setAddressDraft] = useState(props.address || "");
  const allPageSelected = props.data.length > 0 && props.data.every((mail) => selectedIds.includes(mail.id));
  const toggleSelected = (id: number) => setSelectedIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  const selectPage = () => setSelectedIds((prev) => Array.from(new Set([...prev, ...props.data.map((mail) => mail.id)])));
  const clearSelection = () => setSelectedIds([]);
  const batchDelete = useMutation({ mutationFn: async (ids: number[]) => { await Promise.all(ids.map((id) => props.onDelete(id))); }, onSuccess: async () => { setSelectedIds([]); props.setSelected(null); await queryClient.invalidateQueries({ queryKey: props.invalidateKey }); } });
  const selectedMail = useQuery({
    queryKey: ["admin", "parsed-mail", props.selected?.id, props.selected?.raw || props.selected?.message || ""],
    queryFn: () => parseMail(props.selected!),
    enabled: Boolean(props.selected),
    staleTime: 60_000,
  });
  useEffect(() => { setAddressDraft(props.address || ""); }, [props.address]);
  useEffect(() => { setSelectedIds([]); }, [props.page, props.pageSize, props.address]);
  return (
    <Card className="overflow-hidden rounded-lg shadow-none">
      <AdminPanelHeader
        icon={props.setAddress ? Inbox : CircleAlert}
        title={props.title}
        description={props.description}
        count={props.total}
        countLabel="邮件总数"
        actions={<><Button type="button" variant="outline" size="sm" aria-label="刷新邮件列表" disabled={props.fetching} onClick={() => props.refetch()}><RefreshCw className={cn("h-4 w-4", props.fetching && "animate-spin")} />{props.fetching ? "刷新中" : "刷新"}</Button><Button asChild size="sm"><Link href="/compose"><MailPlus className="size-4" />写邮件</Link></Button></>}
      />
      <CardContent className="p-0">
        <div className={cn(props.selected && "hidden xl:block")}>
          {props.setAddress && (
            <form className="flex flex-col gap-2 border-b bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-900/30 sm:flex-row" onSubmit={(event) => { event.preventDefault(); props.setPage(1); props.setAddress?.(addressDraft.trim()); }}>
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input aria-label="按邮箱地址筛选邮件" value={addressDraft} onChange={(event) => setAddressDraft(event.target.value)} placeholder="按邮箱地址筛选，留空显示全部" className="bg-white px-9 dark:bg-slate-950" />
                {addressDraft && <button type="button" aria-label="清空地址筛选输入" title="清空输入" onClick={() => setAddressDraft("")} className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"><X className="size-3.5" /></button>}
              </div>
              <div className="flex shrink-0 gap-2">
                <Button type="submit"><Search className="h-4 w-4" />筛选</Button>
                {(props.address || addressDraft) && <Button type="button" variant="outline" onClick={() => { setAddressDraft(""); props.setPage(1); props.setAddress?.(""); }}>清除</Button>}
              </div>
            </form>
          )}
          {props.address && <div className="flex min-w-0 items-center gap-2 border-b px-3 py-2 text-xs text-muted-foreground dark:border-slate-800"><Badge variant="secondary" className="shrink-0 rounded-md">当前筛选</Badge><span className="truncate font-mono text-slate-700 dark:text-slate-200">{props.address}</span><span className="ml-auto shrink-0">{props.total.toLocaleString("zh-CN")} 封</span></div>}
          <div className="border-b p-3 dark:border-slate-800">
            <BatchActionBar selected={selectedIds.length} totalOnPage={props.data.length} allPageSelected={allPageSelected} onSelectPage={selectPage} onClear={clearSelection} actions={<ConfirmButton title="批量删除邮件" description={`确认删除选中的 ${selectedIds.length} 封邮件？`} onConfirm={() => batchDelete.mutate(selectedIds)} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">删除所选</ConfirmButton>} />
          </div>
          {batchDelete.isPending && <LoadingText text="正在批量删除..." />}
          {batchDelete.isError && <div className="p-3"><ErrorBox message={batchDelete.error.message} /></div>}
        </div>
        <div className="grid xl:grid-cols-[400px_minmax(0,1fr)]">
          <section aria-label="邮件列表" className={cn("admin-master-list h-[620px] min-h-0 overflow-auto border-r bg-white xl:h-[calc(100vh-17rem)] xl:min-h-[560px] dark:border-slate-800 dark:bg-slate-950", props.selected && "hidden xl:block")}>
            {props.loading && <LoadingText text="正在加载邮件..." />}
            {props.error && <div className="p-3"><ErrorBox message={props.error} /></div>}
            {!props.loading && !props.error && props.data.map((mail) => {
              const checked = selectedIds.includes(mail.id);
              const active = props.selected?.id === mail.id;
              return (
                <div key={mail.id} className={cn("flex border-b transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900/60", checked && "bg-brand-50/70 dark:bg-brand-950/20", active && "bg-brand-50 ring-1 ring-inset ring-brand-200 dark:bg-brand-950/30 dark:ring-brand-900")}>
                  <label className="flex shrink-0 items-start px-3 py-3" onClick={(event) => event.stopPropagation()}>
                    <input type="checkbox" className="mt-2.5 h-4 w-4 accent-brand-600" checked={checked} onChange={() => toggleSelected(mail.id)} aria-label={`选择邮件 #${mail.id}`} />
                  </label>
                  <button type="button" aria-label={`打开邮件 ${mail.subject || "无主题"}`} onClick={() => props.setSelected(mail)} className="flex min-w-0 flex-1 gap-3 py-3 pr-3 text-left">
                    <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-900"><MailCheck className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{mail.subject || "无主题"}</div>
                      <div className="mt-1 truncate text-xs text-muted-foreground">{mail.source || "未知来源"}</div>
                      {mail.text && <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">{mail.text}</p>}
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span className="truncate">{mail.address || "未知地址"}</span><time className="shrink-0">{formatDate(mail.created_at)}</time></div>
                    </div>
                  </button>
                </div>
              );
            })}
            {!props.loading && !props.error && !props.data.length && <EmptyText text="暂无邮件" />}
          </section>
          <section aria-label="邮件详情" className={cn("h-[620px] min-h-0 overflow-hidden bg-white xl:h-[calc(100vh-17rem)] xl:min-h-[560px] dark:bg-slate-950", !props.selected && "hidden xl:block")}>
            {!props.selected ? <DetailPlaceholder title="选择一封邮件" description="从左侧列表选择邮件，在这里查看正文、附件和原始信息。" icon={PanelRightOpen} /> : selectedMail.isLoading
              ? <LoadingText text="正在解析邮件详情..." />
              : <MailDetail mail={selectedMail.data || null} onDeleted={() => props.setSelected(null)} onBack={() => props.setSelected(null)} onDelete={props.onDelete} onCompose={props.onCompose} />}
          </section>
        </div>
        <div className={cn(props.selected && "hidden xl:block")}>
          <Pagination page={props.page} pageSize={props.pageSize} total={props.total} onPageChange={props.setPage} onPageSizeChange={props.setPageSize} />
        </div>
      </CardContent>
    </Card>
  );
}

export function AdminSendboxPanel({ initialAddress = "" }: { initialAddress?: string }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [address, setAddress] = useState(initialAddress);
  const [addressDraft, setAddressDraft] = useState(initialAddress);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<SentMail | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [total, setTotal] = useState(0);
  useEffect(() => { setAddress(initialAddress); setAddressDraft(initialAddress); setPage(1); setSelected(null); }, [initialAddress]);
  const sendbox = useQuery({ queryKey: ["admin", "sendbox", page, pageSize, address], queryFn: () => fetchAdminSendbox(pageSize, (page - 1) * pageSize, address.trim()), retry: false });
  const rows = sendbox.data?.results || [];
  useEffect(() => { if (page === 1 || Number(sendbox.data?.count || 0) > 0) setTotal(Number(sendbox.data?.count || 0)); }, [sendbox.data?.count, page]);
  const allPageSelected = rows.length > 0 && rows.every((mail) => selectedIds.includes(mail.id));
  const toggleSelected = (id: number) => setSelectedIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  const selectPage = () => setSelectedIds((prev) => Array.from(new Set([...prev, ...rows.map((mail) => mail.id)])));
  const clearSelection = () => setSelectedIds([]);
  const invalidateSendbox = async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "sendbox"] }); await queryClient.invalidateQueries({ queryKey: ["sendbox"] }); };
  const del = useMutation({ mutationFn: deleteAdminSendboxMail, onSuccess: () => { setSelected(null); void invalidateSendbox(); } });
  const batchDelete = useMutation({ mutationFn: async (ids: number[]) => { await Promise.all(ids.map((id) => deleteAdminSendboxMail(id))); }, onSuccess: async () => { setSelectedIds([]); setSelected(null); await invalidateSendbox(); } });
  const openCompose = () => router.push("/compose");
  useEffect(() => { setSelectedIds([]); }, [page, pageSize, address]);
  return (
    <Card className="overflow-hidden rounded-lg shadow-none">
      <AdminPanelHeader
        icon={Send}
        title="发件箱"
        description="查看管理员或邮箱地址发出的邮件。"
        count={total}
        countLabel="发件总数"
        actions={<><Button type="button" variant="outline" size="sm" aria-label="刷新发件列表" disabled={sendbox.isFetching} onClick={() => void sendbox.refetch()}><RefreshCw className={cn("h-4 w-4", sendbox.isFetching && "animate-spin")} />{sendbox.isFetching ? "刷新中" : "刷新"}</Button><Button type="button" size="sm" onClick={openCompose}><MailPlus className="h-4 w-4" />写邮件</Button></>}
      />
      <CardContent className="p-0">
        <div className={cn(selected && "hidden xl:block")}>
          <form className="flex flex-col gap-2 border-b bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-900/30 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setPage(1); setAddress(addressDraft.trim()); }}>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input aria-label="按发送来源筛选发件" value={addressDraft} onChange={(event) => setAddressDraft(event.target.value)} placeholder="按发送来源筛选，留空显示全部" className="bg-white px-9 dark:bg-slate-950" />
              {addressDraft && <button type="button" aria-label="清空发送来源输入" title="清空输入" onClick={() => setAddressDraft("")} className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"><X className="size-3.5" /></button>}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="submit"><Search className="h-4 w-4" />筛选</Button>
              {(address || addressDraft) && <Button type="button" variant="outline" onClick={() => { setAddressDraft(""); setAddress(""); setPage(1); }}>清除</Button>}
            </div>
          </form>
          {address && <div className="flex min-w-0 items-center gap-2 border-b px-3 py-2 text-xs text-muted-foreground dark:border-slate-800"><Badge variant="secondary" className="shrink-0 rounded-md">当前筛选</Badge><span className="truncate font-mono text-slate-700 dark:text-slate-200">{address}</span><span className="ml-auto shrink-0">{total.toLocaleString("zh-CN")} 封</span></div>}
          <div className="border-b p-3 dark:border-slate-800">
            <BatchActionBar selected={selectedIds.length} totalOnPage={rows.length} allPageSelected={allPageSelected} onSelectPage={selectPage} onClear={clearSelection} actions={<ConfirmButton title="批量删除发件" description={`确认删除选中的 ${selectedIds.length} 封发件记录？`} onConfirm={() => batchDelete.mutate(selectedIds)} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">删除所选</ConfirmButton>} />
          </div>
          {batchDelete.isPending && <LoadingText text="正在批量删除..." />}
          {batchDelete.isError && <div className="p-3"><ErrorBox message={batchDelete.error.message} /></div>}
        </div>
        <div className="grid xl:grid-cols-[400px_minmax(0,1fr)]">
          <section aria-label="发件列表" className={cn("admin-master-list h-[620px] min-h-0 overflow-auto border-r bg-white xl:h-[calc(100vh-17rem)] xl:min-h-[560px] dark:border-slate-800 dark:bg-slate-950", selected && "hidden xl:block")}>
            {sendbox.isLoading && <LoadingText text="正在加载发件记录..." />}
            {sendbox.isError && <div className="p-3"><ErrorBox message={sendbox.error.message} /></div>}
            {!sendbox.isLoading && !sendbox.isError && rows.map((mail) => {
              const item = parseSentPayload(mail);
              const checked = selectedIds.includes(mail.id);
              const active = selected?.id === mail.id;
              return (
                <div key={mail.id} className={cn("flex border-b transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900/60", checked && "bg-brand-50/70 dark:bg-brand-950/20", active && "bg-brand-50 ring-1 ring-inset ring-brand-200 dark:bg-brand-950/30 dark:ring-brand-900")}>
                  <label className="flex shrink-0 items-start px-3 py-3" onClick={(event) => event.stopPropagation()}>
                    <input type="checkbox" className="mt-2.5 h-4 w-4 accent-brand-600" checked={checked} onChange={() => toggleSelected(mail.id)} aria-label={`选择发件 #${mail.id}`} />
                  </label>
                  <button type="button" aria-label={`打开发件 ${item.subject}`} onClick={() => setSelected(mail)} className="flex min-w-0 flex-1 gap-3 py-3 pr-3 text-left">
                    <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/35 dark:text-brand-300"><Send className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{item.subject}</div>
                      <div className="mt-1 truncate text-xs text-muted-foreground">{item.from} → {item.to}</div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">{item.preview || "无正文预览"}</p>
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>#{mail.id}</span><time>{formatDate(mail.created_at)}</time></div>
                    </div>
                  </button>
                </div>
              );
            })}
            {!sendbox.isLoading && !sendbox.isError && !rows.length && <EmptyText text="暂无发件记录" />}
          </section>
          <section aria-label="发件详情" className={cn("h-[620px] min-h-0 overflow-hidden bg-white xl:h-[calc(100vh-17rem)] xl:min-h-[560px] dark:bg-slate-950", !selected && "hidden xl:block")}>
            {selected ? <SentDetail mail={selected} onDeleted={() => setSelected(null)} onBack={() => setSelected(null)} onDelete={(id) => del.mutateAsync(id)} /> : <DetailPlaceholder title="选择一封发件" description="从左侧列表选择发件记录，在这里查看发送对象、正文和投递内容。" icon={PanelRightOpen} />}
          </section>
        </div>
        <div className={cn(selected && "hidden xl:block")}>
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </div>
      </CardContent>
    </Card>
  );
}



type WorkerConfigEntry = {
  key: string;
  label: string;
  desc: string;
  value: unknown;
  tone?: "emerald" | "blue" | "amber" | "rose" | "slate";
};

type WorkerConfigGroup = {
  title: string;
  desc: string;
  entries: WorkerConfigEntry[];
};

type WorkerConfigMeta = { label: string; desc: string; group: string; tone?: WorkerConfigEntry["tone"] };

const GROUPS = {
  required: { title: "必填变量", desc: "部署和鉴权必须的核心配置。" },
  admin: { title: "后台与管理", desc: "管理员控制台、站点私有密码和管理风险开关。" },
  address: { title: "邮箱与地址", desc: "域名、地址生成、子域名和地址校验相关配置。" },
  receive: { title: "收件与附件", desc: "收件过滤、垃圾邮件检查、转发、附件处理和邮件压缩。" },
  send: { title: "发件能力", desc: "发件额度、SEND_MAIL binding、SMTP/IMAP 展示与发件域名限制。" },
  user: { title: "用户与角色", desc: "普通用户创建/删除邮箱、角色、匿名用户和无限发件角色。" },
  web: { title: "网页展示", desc: "前端标题、公告、页脚、GitHub 链接、状态页和 Turnstile 人机验证。" },
  integration: { title: "通知与集成", desc: "Webhook、Telegram Bot、邮件转发和其它 Worker 增强。" },
  other: { title: "其它配置", desc: "Worker 返回但尚未在文档字典中明确匹配的配置。" },
} as const;

const groupOrder = Object.values(GROUPS).map((group) => group.title);

const workerConfigLabels: Record<string, WorkerConfigMeta> = {
  DOMAINS: { label: "临时邮箱域名", desc: "用于临时邮箱的所有域名；需要先在 Cloudflare Email Routing 中启用并配置 Catch-all 到 Worker。", group: GROUPS.required.title, tone: "emerald" },
  JWT_SECRET: { label: "JWT 签名密钥", desc: "用于签名 JWT 的密钥，JWT 用于登录鉴权；建议使用随机字符串。", group: GROUPS.required.title, tone: "rose" },
  ADMIN_PASSWORDS: { label: "管理员密码", desc: "Admin 控制台密码列表；不配置则不允许访问控制台。", group: GROUPS.required.title, tone: "rose" },
  HAS_ADMIN_PASSWORDS: { label: "管理员密码状态", desc: "只读状态：后端是否已经配置管理员密码。", group: GROUPS.admin.title, tone: "rose" },
  HAS_JWT_SECRET: { label: "JWT 密钥状态", desc: "只读状态：后端是否已经配置 JWT 签名密钥。", group: GROUPS.admin.title, tone: "rose" },
  HAS_PASSWORD: { label: "站点私有密码状态", desc: "只读状态：站点是否配置了访问密码。", group: GROUPS.admin.title, tone: "rose" },
  PASSWORDS: { label: "网站私有密码", desc: "配置后需要输入密码才能访问网站。", group: GROUPS.admin.title, tone: "rose" },
  DISABLE_ADMIN_PASSWORD_CHECK: { label: "禁用管理员密码检查", desc: "危险开关：开启后管理员控制台不进行密码或用户检查。", group: GROUPS.admin.title, tone: "rose" },
  ENABLE_USER_CREATE_EMAIL: { label: "允许用户创建邮箱", desc: "是否允许用户创建邮箱；不配置默认不允许。", group: GROUPS.required.title, tone: "emerald" },
  ENABLE_USER_DELETE_EMAIL: { label: "允许用户删除邮箱", desc: "是否允许用户删除自己的邮箱地址。", group: GROUPS.required.title, tone: "amber" },
  DISABLE_ANONYMOUS_USER_CREATE_EMAIL: { label: "禁用匿名创建邮箱", desc: "设置为 true 后，用户只能在登录后创建邮箱地址。", group: GROUPS.user.title, tone: "amber" },
  NO_LIMIT_SEND_ROLE: { label: "无限发件角色", desc: "可以无限发送邮件的角色，多个角色使用逗号分隔。", group: GROUPS.user.title, tone: "blue" },
  USER_ROLES: { label: "用户角色配置", desc: "用户角色列表；domains 为空时使用 DEFAULT_DOMAINS，prefix 为 null 时使用默认前缀。", group: GROUPS.user.title, tone: "blue" },
  DEFAULT_DOMAINS: { label: "默认可用域名", desc: "默认用户可用的域名，用于未登录或未分配角色的用户。", group: GROUPS.address.title, tone: "emerald" },
  DOMAIN_LABELS: { label: "域名显示名称", desc: "用于中文域名或自定义展示，可为域名提供更可读的显示名。", group: GROUPS.address.title, tone: "slate" },
  ENABLE_CREATE_ADDRESS_SUBDOMAIN_MATCH: { label: "允许子域名后缀匹配", desc: "允许创建邮箱 API 接受 foo.example.com 这类子域名，前提是允许域名中有 example.com。", group: GROUPS.address.title, tone: "emerald" },
  RANDOM_SUBDOMAIN_DOMAINS: { label: "随机子域名基础域", desc: "允许启用随机子域名的基础域名列表；需要额外在 DNS 配置通配 MX 记录。", group: GROUPS.address.title, tone: "emerald" },
  RANDOM_SUBDOMAIN_LENGTH: { label: "随机子域名长度", desc: "随机子域名的长度，默认 8，范围 1-63。", group: GROUPS.address.title, tone: "slate" },
  SUBDOMAIN_FORWARD_ADDRESS_LIST: { label: "子域名/规则转发", desc: "子域名或规则转发配置，支持按域名和来源地址正则过滤转发。", group: GROUPS.integration.title, tone: "blue" },
  FORWARD_ADDRESS_LIST: { label: "全局转发地址", desc: "全局转发地址列表；不配置则不启用，启用后所有邮件都会转发到列表中的地址。", group: GROUPS.receive.title, tone: "blue" },
  ENABLE_AUTO_REPLY: { label: "允许自动回复", desc: "允许自动回复邮件；发件人过滤支持留空、前缀匹配和 /regex/ 正则语法。", group: GROUPS.receive.title, tone: "blue" },
  ENABLE_CHECK_JUNK_MAIL: { label: "启用垃圾邮件检查", desc: "是否启用垃圾邮件检查，需要配合 JUNK_MAIL_CHECK_LIST 和 JUNK_MAIL_FORCE_PASS_LIST 使用。", group: GROUPS.receive.title, tone: "amber" },
  JUNK_MAIL_CHECK_LIST: { label: "垃圾邮件检查列表", desc: "任何一项存在且不通过时，邮件被判定为垃圾邮件。", group: GROUPS.receive.title, tone: "amber" },
  JUNK_MAIL_FORCE_PASS_LIST: { label: "垃圾邮件强制通过列表", desc: "任何一项不存在或不通过时，邮件被判定为垃圾邮件。", group: GROUPS.receive.title, tone: "amber" },
  REMOVE_EXCEED_SIZE_ATTACHMENT: { label: "移除超大附件", desc: "如果附件大小超过 2MB，则删除附件；邮件可能因解析而丢失部分信息。", group: GROUPS.receive.title, tone: "amber" },
  REMOVE_ALL_ATTACHMENT: { label: "移除所有附件", desc: "移除邮件中的所有附件；邮件可能因解析而丢失部分信息。", group: GROUPS.receive.title, tone: "amber" },
  ENABLE_MAIL_GZIP: { label: "启用邮件 Gzip 压缩", desc: "新邮件将 Gzip 压缩存到 raw_blob 字段，可节省 D1 空间；需先迁移数据库 Schema，且会增加 CPU 开销。", group: GROUPS.receive.title, tone: "amber" },
  DEFAULT_SEND_BALANCE: { label: "默认发件余额", desc: "默认发送邮件余额；大于 0 时用户打开设置页或首次发件时会自动初始化。", group: GROUPS.send.title, tone: "blue" },
  SMTP_IMAP_PROXY_CONFIG: { label: "SMTP/IMAP 代理展示配置", desc: "在前端弹窗中展示 SMTP/IMAP 代理连接信息；仅用于展示，不会启动代理服务。", group: GROUPS.send.title, tone: "blue" },
  SEND_MAIL_DOMAINS: { label: "SEND_MAIL 发件域名限制", desc: "限制 SEND_MAIL binding 可用于哪些发件域名；留空或不配置时允许所有域名。", group: GROUPS.send.title, tone: "blue" },
  TITLE: { label: "网站标题", desc: "自定义前端页面网站标题，支持 HTML。", group: GROUPS.web.title, tone: "blue" },
  ANNOUNCEMENT: { label: "网站公告", desc: "自定义前端页面公告，支持 HTML。", group: GROUPS.web.title, tone: "blue" },
  COPYRIGHT: { label: "页脚版权文本", desc: "自定义前端界面页脚文本，支持 HTML。", group: GROUPS.web.title, tone: "slate" },
  STATUS_URL: { label: "状态监控页面", desc: "状态监控页面 URL，配置后前端显示 Status 菜单按钮。", group: GROUPS.web.title, tone: "blue" },
  CF_TURNSTILE_SITE_KEY: { label: "Turnstile Site Key", desc: "Cloudflare Turnstile 人机验证站点密钥，用于新建邮箱、注册验证码等场景。", group: GROUPS.web.title, tone: "rose" },
  CF_TURNSTILE_SECRET_KEY: { label: "Turnstile Secret Key", desc: "Cloudflare Turnstile 人机验证服务端密钥。", group: GROUPS.web.title, tone: "rose" },
  ENABLE_WEBHOOK: { label: "启用 Webhook", desc: "是否启用 webhook 邮件事件推送。", group: GROUPS.integration.title, tone: "blue" },
  FRONTEND_URL: { label: "前端地址", desc: "前端 URL，用于 webhook 发送邮件链接。", group: GROUPS.integration.title, tone: "blue" },
  TG_MAX_ADDRESS: { label: "Telegram 最多绑定邮箱数", desc: "Telegram Bot 用户最多可绑定的邮箱数量。", group: GROUPS.integration.title, tone: "blue" },
  ENABLE_TG_PUSH_ATTACHMENT: { label: "Telegram 推送附件", desc: "是否启用 Telegram 推送邮件附件，默认 false，单文件限制 50MB。", group: GROUPS.integration.title, tone: "blue" },
};

const normalizeWorkerKey = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[\s-]+/g, "_").toUpperCase();

function guessWorkerConfigMeta(key: string, value: unknown): WorkerConfigMeta {
  const direct = workerConfigLabels[key] || workerConfigLabels[normalizeWorkerKey(key)];
  if (direct) return direct;
  const normalized = normalizeWorkerKey(key);
  if (/DOMAIN|PREFIX|ADDRESS/.test(normalized)) return { label: "邮箱地址配置", desc: "与域名、子域名、邮箱地址生成或地址校验相关的配置。", group: GROUPS.address.title, tone: "emerald" };
  if (/SMTP|IMAP|SEND|RESEND/.test(normalized)) return { label: "发件配置", desc: "与发送邮件、SMTP/IMAP 或发件通道相关的配置。", group: GROUPS.send.title, tone: "blue" };
  if (/MAIL|ATTACHMENT|JUNK|FORWARD|BLACK_LIST|GZIP/.test(normalized)) return { label: "收件配置", desc: "与收件、附件、转发、垃圾邮件或邮件存储相关的配置。", group: GROUPS.receive.title, tone: "blue" };
  if (/USER|ROLE|LOGIN|REGISTER|OAUTH/.test(normalized)) return { label: "用户配置", desc: "与用户、角色、登录或 OAuth 相关的配置。", group: GROUPS.user.title, tone: "blue" };
  if (/WEBHOOK|TG|TELEGRAM|ANOTHER_WORKER/.test(normalized)) return { label: "集成配置", desc: "与 Webhook、Telegram 或其它 Worker 集成相关的配置。", group: GROUPS.integration.title, tone: "blue" };
  if (/TITLE|ANNOUNCEMENT|COPYRIGHT|GITHUB|STATUS|TURNSTILE|LANG/.test(normalized)) return { label: "网页展示配置", desc: "与前端展示、人机验证或状态页相关的配置。", group: GROUPS.web.title, tone: "slate" };
  if (/ADMIN|PASSWORD|SECRET|TOKEN|KEY|AUTH|ALLOW|BLOCK|IP|WHITE/.test(normalized)) return { label: "安全配置", desc: "与权限、密钥、鉴权、黑白名单或风控相关的配置。", group: GROUPS.admin.title, tone: "rose" };
  if (typeof value === "boolean" || /^ENABLE|DISABLE|IS|HAS/.test(normalized)) return { label: "功能开关", desc: "控制某项功能是否启用的配置。", group: GROUPS.other.title, tone: "emerald" };
  return { label: "未匹配配置", desc: "Worker 返回的其它只读配置，尚未在文档字典中明确匹配。", group: GROUPS.other.title, tone: "slate" };
}

function isSensitiveConfigKey(key: string) {
  return /password|passwd|secret|token|api[_-]?key|private|credential|auth/i.test(key);
}

function maskConfigValue(value: unknown) {
  const text = String(value ?? "");
  if (!text) return "未配置";
  if (text.length <= 8) return "••••••";
  return `${text.slice(0, 3)}••••••${text.slice(-3)}`;
}

function formatConfigPrimitive(key: string, value: unknown, reveal = false) {
  if (isSensitiveConfigKey(key) && !reveal) return maskConfigValue(value);
  if (value == null || value === "") return "未配置";
  if (typeof value === "boolean") return value ? "已启用" : "未启用";
  if (Array.isArray(value)) return value.length ? value.join("、") : "空列表";
  if (typeof value === "object") return "复杂配置";
  return String(value);
}

function WorkerConfigValue({ item }: { item: WorkerConfigEntry }) {
  const { key, value } = item;
  const sensitive = isSensitiveConfigKey(key) && typeof value !== "boolean";
  const [reveal, setReveal] = useState(false);
  if (typeof value === "boolean") {
    return <Badge className={cn(value ? "bg-emerald-600 text-white hover:bg-emerald-600" : "bg-slate-200 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200")}>{value ? "已启用" : "未启用"}</Badge>;
  }
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-muted-foreground">空列表</span>;
    if (sensitive && !reveal) return <SensitiveValue value={maskConfigValue(value.join("、"))} onToggle={() => setReveal(true)} reveal={false} />;
    return <div className="space-y-2"><div className="flex flex-wrap gap-1.5">{value.map((entry, index) => <Badge key={`${key}-${index}`} variant="secondary" className="max-w-full truncate">{String(entry)}</Badge>)}</div>{sensitive && <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setReveal(false)}><EyeOff className="h-3.5 w-3.5" /> 隐藏</Button>}</div>;
  }
  if (value && typeof value === "object") {
    if (sensitive && !reveal) return <SensitiveValue value="••••••" onToggle={() => setReveal(true)} reveal={false} />;
    return <div className="space-y-2"><pre className="max-h-40 overflow-auto rounded-xl bg-slate-950 p-3 text-xs leading-5 text-slate-100 shadow-inner">{JSON.stringify(value, null, 2)}</pre>{sensitive && <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setReveal(false)}><EyeOff className="h-3.5 w-3.5" /> 隐藏</Button>}</div>;
  }
  if (sensitive) return <SensitiveValue value={formatConfigPrimitive(key, value, reveal)} onToggle={() => setReveal((current) => !current)} reveal={reveal} />;
  return <div className="break-all text-sm font-semibold text-slate-900 dark:text-slate-100">{formatConfigPrimitive(key, value)}</div>;
}

function SensitiveValue({ value, reveal, onToggle }: { value: string; reveal: boolean; onToggle: () => void }) {
  return <div className="flex flex-wrap items-center gap-2"><div className="break-all text-sm font-semibold text-slate-900 dark:text-slate-100">{value}</div><Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={onToggle}>{reveal ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}{reveal ? "隐藏" : "显示"}</Button></div>;
}

function WorkerConfigCard({ item }: { item: WorkerConfigEntry }) {
  return (
    <article className="grid min-w-0 gap-4 border-b border-slate-200 px-4 py-4 last:border-b-0 dark:border-slate-800 lg:grid-cols-[minmax(260px,0.9fr)_minmax(0,1.1fr)] lg:px-5">
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={cn(
            "size-2 shrink-0 rounded-full",
            item.tone === "emerald" && "bg-emerald-500",
            item.tone === "blue" && "bg-blue-500",
            item.tone === "amber" && "bg-amber-500",
            item.tone === "rose" && "bg-rose-500",
            (!item.tone || item.tone === "slate") && "bg-slate-400",
          )} />
          <h4 className="font-semibold text-slate-950 dark:text-slate-50">{item.label}</h4>
          <code title={item.key} className="max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">{item.key}</code>
        </div>
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{item.desc}</p>
      </div>
      <div className="min-w-0 self-center lg:border-l lg:border-slate-200 lg:pl-5 dark:lg:border-slate-800">
        <WorkerConfigValue item={item} />
      </div>
    </article>
  );
}

function DetailPlaceholder({ title, description, icon: Icon }: { title: string; description: string; icon: LucideIcon }) {
  return (
    <div className="grid h-full place-items-center p-8 text-center">
      <div className="max-w-xs">
        <span className="mx-auto grid size-11 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500"><Icon className="size-5" /></span>
        <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

type WorkerViewFilter = "all" | "configured" | "enabled" | "disabled";

export function WorkerConfigPanel() {
  const [keyword, setKeyword] = useState("");
  const [viewFilter, setViewFilter] = useState<WorkerViewFilter>("all");
  const config = useQuery({ queryKey: ["admin", "worker-config"], queryFn: fetchWorkerConfig, retry: false });
  const entries = useMemo(() => Object.entries(config.data || {}), [config.data]);
  const cards = useMemo(() => entries.map(([key, value]) => {
    const meta = guessWorkerConfigMeta(key, value);
    return { key, value, label: meta.label, desc: meta.desc, tone: meta.tone, group: meta.group };
  }), [entries]);
  const normalizedKeyword = keyword.trim().toLowerCase();
  const filteredCards = useMemo(() => cards.filter((item) => {
    const matchesKeyword = !normalizedKeyword || `${item.key} ${item.label} ${item.desc}`.toLowerCase().includes(normalizedKeyword);
    const hasValue = item.value != null && item.value !== "" && (!Array.isArray(item.value) || item.value.length > 0);
    const matchesView = viewFilter === "all" || viewFilter === "configured" && hasValue || viewFilter === "enabled" && item.value === true || viewFilter === "disabled" && item.value === false;
    return matchesKeyword && matchesView;
  }), [cards, normalizedKeyword, viewFilter]);
  const groups: WorkerConfigGroup[] = useMemo(() => groupOrder.map((title) => ({ title, desc: Object.values(GROUPS).find((group) => group.title === title)?.desc || "", entries: filteredCards.filter((item) => item.group === title) })).filter((group) => group.entries.length), [filteredCards]);
  const enabledCount = entries.filter(([, value]) => value === true).length;
  const disabledCount = entries.filter(([, value]) => value === false).length;
  const configuredCount = entries.filter(([, value]) => value != null && value !== "" && (!Array.isArray(value) || value.length > 0)).length;

  const summary = [
    { label: "配置项", value: entries.length },
    { label: "已配置", value: configuredCount },
    { label: "开启项", value: enabledCount },
    { label: "关闭项", value: disabledCount },
  ];
  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <header className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-950 dark:text-slate-50">
              <Settings className="h-5 w-5 text-brand-600" />
              Worker 配置总览
            </h3>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">按功能分组查看当前 Worker 暴露的配置，并保留原始变量名用于排查。</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative min-w-0 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input aria-label="搜索 Worker 配置" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索名称或变量" className="h-9 px-9" />
              {keyword && <button type="button" aria-label="清除 Worker 配置搜索" title="清除搜索" onClick={() => setKeyword("")} className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"><X className="size-3.5" /></button>}
            </div>
            <Select value={viewFilter} onValueChange={(value) => setViewFilter(value as WorkerViewFilter)}>
              <SelectTrigger aria-label="筛选 Worker 配置" className="h-9 sm:w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel className="normal-case tracking-normal">显示范围</SelectLabel>
                  <SelectItem value="all">全部配置</SelectItem>
                  <SelectItem value="configured">已配置</SelectItem>
                  <SelectItem value="enabled">已开启</SelectItem>
                  <SelectItem value="disabled">已关闭</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" size="sm" disabled={config.isFetching} onClick={() => config.refetch()}>
              <RefreshCw className={cn("h-4 w-4", config.isFetching && "animate-spin")} />
              {config.isFetching ? "刷新中" : "刷新配置"}
            </Button>
          </div>
        </header>
        <dl className="grid gap-px border-t bg-slate-200 sm:grid-cols-2 xl:grid-cols-4 dark:bg-slate-800">
          {summary.map((item) => (
            <div key={item.label} className="bg-white px-5 py-4 dark:bg-slate-950">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums text-slate-950 dark:text-white">{item.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-2.5 text-xs text-muted-foreground dark:border-slate-800">
          <span>{normalizedKeyword || viewFilter !== "all" ? `当前显示 ${filteredCards.length} / ${entries.length} 项配置` : `共 ${entries.length} 项配置，分为 ${groups.length} 组`}</span>
          {(normalizedKeyword || viewFilter !== "all") && <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => { setKeyword(""); setViewFilter("all"); }}><X className="size-3.5" />清除筛选</Button>}
        </div>
      </section>
      {config.isLoading && <LoadingText text="正在读取 Worker 配置..." />}
      {config.error && <ErrorBox message={config.error.message} />}
      {groups.map((group) => (
        <section key={group.title} className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
          <header className="flex flex-col gap-1 border-b px-4 py-4 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="font-semibold text-slate-950 dark:text-slate-50">{group.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{group.desc}</p>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">{group.entries.length} 项</span>
          </header>
          <div>
            {group.entries.map((item) => <WorkerConfigCard key={item.key} item={item} />)}
          </div>
        </section>
      ))}
      {!config.isLoading && !groups.length && <EmptyText text={normalizedKeyword || viewFilter !== "all" ? "没有匹配当前条件的配置项" : "暂无可展示配置"} />}
    </div>
  );
}

const advancedItems = [
  { key: "account", label: "账号配置", icon: UserCog, desc: "地址规则、发送限制与黑白名单", group: "core" },
  { key: "sender", label: "发件权限", icon: Shield, desc: "发件来源、启用状态与额度", group: "core" },
  { key: "sendMail", label: "管理员发信", icon: Send, desc: "后台直接发送邮件", group: "core" },
  { key: "users", label: "用户管理", icon: Users, desc: "用户、角色、密码", group: "user" },
  { key: "userSettings", label: "用户设置", icon: Settings, desc: "注册、验证与用户侧策略", group: "user" },
  { key: "oauth2", label: "OAuth2 登录", icon: Globe2, desc: "第三方登录配置", group: "user" },
  { key: "roleAddress", label: "角色地址配置", icon: ShieldCheck, desc: "按角色限制地址数量", group: "user" },
  { key: "webhook", label: "Webhook", icon: Webhook, desc: "通用 Webhook 推送", group: "integrations" },
  { key: "mailWebhook", label: "邮件 Webhook", icon: Radio, desc: "邮件事件推送与测试", group: "integrations" },
  { key: "telegram", label: "Telegram", icon: MessageCircle, desc: "机器人推送配置", group: "integrations" },
  { key: "ip", label: "IP 风控", icon: Ban, desc: "IP、ASN 与指纹黑白名单", group: "security" },
  { key: "ai", label: "AI 提取", icon: Bot, desc: "AI 提取允许范围", group: "security" },
  { key: "maintenance", label: "维护清理", icon: Wrench, desc: "自动清理与手动清理", group: "ops" },
  { key: "database", label: "数据库", icon: Database, desc: "版本、初始化、迁移", group: "ops" },
] as const;
type AdvancedKey = typeof advancedItems[number]["key"];
type AdvancedGroup = typeof advancedItems[number]["group"];
const advancedGroups: Array<{ key: AdvancedGroup; label: string; desc: string }> = [
  { key: "core", label: "常用", desc: "发信、账号和地址策略" },
  { key: "user", label: "用户", desc: "账号、角色与登录" },
  { key: "integrations", label: "集成", desc: "Webhook 与通知" },
  { key: "security", label: "安全", desc: "风控与 AI" },
  { key: "ops", label: "维护", desc: "清理和数据库" },
];
function isAdvancedKey(value: string | null): value is AdvancedKey {
  return Boolean(value && advancedItems.some((item) => item.key === value));
}

export function AdvancedPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get("section");
  const initialItem = advancedItems.find((item) => item.key === (isAdvancedKey(sectionParam) ? sectionParam : "account")) || advancedItems[0];
  const [active, setActive] = useState<AdvancedKey>(initialItem.key);
  const [group, setGroup] = useState<AdvancedGroup>(initialItem.group);
  const [keyword, setKeyword] = useState("");
  const [pendingNavigation, setPendingNavigation] = useState<AdvancedKey | null>(null);
  const current = advancedItems.find((item) => item.key === active) || advancedItems[0];
  const normalizedKeyword = keyword.trim().toLowerCase();
  const filteredItems = advancedItems.filter((item) => {
    const matchesKeyword = !normalizedKeyword || `${item.label} ${item.desc}`.toLowerCase().includes(normalizedKeyword);
    return matchesKeyword && (normalizedKeyword ? true : item.group === group);
  });
  useEffect(() => {
    if (!isAdvancedKey(sectionParam) || sectionParam === active) return;
    const item = advancedItems.find((entry) => entry.key === sectionParam);
    if (!item) return;
    setActive(item.key);
    setGroup(item.group);
    setKeyword("");
  }, [active, sectionParam]);
  useEffect(() => {
    const protectUnsavedChanges = (event: BeforeUnloadEvent) => {
      if (!document.querySelector('[data-settings-dirty="true"]')) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", protectUnsavedChanges);
    return () => window.removeEventListener("beforeunload", protectUnsavedChanges);
  }, []);
  const commitActive = (next: AdvancedKey) => {
    const item = advancedItems.find((entry) => entry.key === next);
    if (!item) return;
    setGroup(item.group);
    setActive(next);
    setKeyword("");
    const params = new URLSearchParams(searchParams.toString());
    params.set("section", next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };
  const selectActive = (next: AdvancedKey) => {
    if (next === active) return;
    if (document.querySelector('[data-settings-dirty="true"]')) {
      setPendingNavigation(next);
      return;
    }
    commitActive(next);
  };
  const selectGroup = (next: AdvancedGroup) => {
    setKeyword("");
    const first = advancedItems.find((item) => item.group === next);
    if (first?.key === active) setGroup(next);
    else if (first) selectActive(first.key);
  };
  const currentGroup = advancedGroups.find((item) => item.key === group);
  const currentGroupItems = advancedItems.filter((item) => item.group === group);
  const currentGroupIndex = Math.max(0, currentGroupItems.findIndex((item) => item.key === active));
  const previousItem = currentGroupItems[currentGroupIndex - 1];
  const nextItem = currentGroupItems[currentGroupIndex + 1];
  return (
    <>
    <div className="grid min-w-0 gap-5 xl:grid-cols-[288px_minmax(0,1fr)] xl:items-stretch">
      <aside className="self-stretch rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="overflow-hidden rounded-lg bg-white dark:bg-slate-950 xl:sticky xl:top-4">
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
              <Webhook className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-slate-950 dark:text-slate-50">设置模块</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">选择要维护的 Worker 功能</p>
            </div>
          </div>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input aria-label="搜索高级设置" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索全部设置" className="h-9 px-9" />
            {keyword && (
              <button type="button" onClick={() => setKeyword("")} aria-label="清除设置搜索" className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200">
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="border-y p-2 dark:border-slate-800" aria-label="设置分类">
          <div className="grid grid-cols-5 gap-1">
            {advancedGroups.map((item) => {
              const count = advancedItems.filter((entry) => entry.group === item.key).length;
              const selected = group === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectGroup(item.key)}
                  className={cn(
                    "rounded-md px-1 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                    selected
                      ? "bg-brand-50 text-brand-800 dark:bg-brand-950/45 dark:text-brand-200"
                      : "text-muted-foreground hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-900 dark:hover:text-white",
                  )}
                >
                  {item.label} <span className="text-[10px] opacity-60">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="border-b px-3 py-2 text-xs text-muted-foreground dark:border-slate-800">
          {normalizedKeyword ? `在全部设置中找到 ${filteredItems.length} 项` : currentGroup?.desc}
        </div>
        <div className="p-3 xl:hidden">
          <Select value={filteredItems.some((item) => item.key === active) ? active : ""} onValueChange={(value) => selectActive(value as AdvancedKey)} disabled={!filteredItems.length}>
            <SelectTrigger aria-label="选择高级设置模块" className="h-11 rounded-md shadow-none"><SelectValue placeholder={normalizedKeyword ? "选择搜索结果" : "选择设置模块"} /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel className="normal-case tracking-normal">{normalizedKeyword ? "全部设置搜索结果" : `${currentGroup?.label}设置`}</SelectLabel>
                {filteredItems.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}{normalizedKeyword ? ` · ${advancedGroups.find((entry) => entry.key === item.group)?.label}` : ""}</SelectItem>)}
              </SelectGroup>
            </SelectContent>
          </Select>
          <p className="mt-2 truncate px-1 text-xs text-muted-foreground">{current.desc}</p>
        </div>
        <nav aria-label="高级设置模块" className="hidden auto-rows-min content-start gap-1 p-2 xl:grid xl:max-h-[calc(100vh-350px)] xl:min-h-[280px] xl:overflow-auto">
          {filteredItems.map((item) => {
            const ItemIcon = item.icon;
            const selected = active === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={selected ? "page" : undefined}
                onClick={() => selectActive(item.key)}
                className={cn(
                  "group relative flex min-w-0 items-center gap-3 rounded-md px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  selected
                    ? "bg-brand-50 text-brand-950 dark:bg-brand-950/40 dark:text-brand-50"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white",
                )}
              >
                {selected && <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-brand-600 dark:bg-brand-400" />}
                <span className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-md",
                  selected
                    ? "text-brand-700 dark:text-brand-300"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400",
                )}>
                  <ItemIcon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.label}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">{normalizedKeyword ? `${advancedGroups.find((entry) => entry.key === item.group)?.label} · ` : ""}{item.desc}</span>
                </span>
              </button>
            );
          })}
          {!filteredItems.length && <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground sm:col-span-2 xl:col-span-1">没有匹配的设置项</div>}
        </nav>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="mb-3 flex min-h-9 items-center justify-between gap-3 border-b border-slate-200 pb-3 text-xs text-muted-foreground dark:border-slate-800">
          <span><strong className="font-semibold text-slate-700 dark:text-slate-200">{currentGroup?.label}</strong> · {currentGroupIndex + 1} / {currentGroupItems.length}</span>
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon" className="size-8" disabled={!previousItem} onClick={() => previousItem && selectActive(previousItem.key)} aria-label="上一个设置模块" title="上一个设置模块"><ChevronLeft className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" disabled={!nextItem} onClick={() => nextItem && selectActive(nextItem.key)} aria-label="下一个设置模块" title="下一个设置模块"><ChevronRight className="size-4" /></Button>
          </div>
        </div>
        {active === "account" && <AccountSettingsForm />}
        {active === "webhook" && <WebhookSettingsForm />}
        {active === "mailWebhook" && <MailWebhookSettingsForm />}
        {active === "users" && <UserManagementPanel />}
        {active === "sender" && <SenderAccessPanel />}
        {active === "userSettings" && <UserSettingsForm />}
        {active === "oauth2" && <Oauth2SettingsForm />}
        {active === "ip" && <IpBlacklistForm />}
        {active === "ai" && <AiExtractForm />}
        {active === "maintenance" && <MaintenancePanel />}
        {active === "database" && <DatabaseManagerPanel />}
        {active === "telegram" && <TelegramPanel />}
        {active === "sendMail" && <AdminSendMailPanel />}
        {active === "roleAddress" && <RoleAddressConfigForm />}
      </div>
    </div>
    <Dialog open={pendingNavigation !== null} onOpenChange={(open) => !open && setPendingNavigation(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>放弃未保存的修改？</DialogTitle><DialogDescription>当前设置模块仍有未保存内容。切换后，这些修改将被丢弃。</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="outline" onClick={() => setPendingNavigation(null)}>继续编辑</Button><Button variant="destructive" onClick={() => { const next = pendingNavigation; setPendingNavigation(null); if (next) commitActive(next); }}>放弃并切换</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}



function AccountSettingsForm() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "account-settings"], queryFn: fetchAdminAccountSettings, retry: false });
  const [draft, setDraft] = useState<Record<string, any>>({});
  useEffect(() => { if (data) setDraft(data); }, [data]);
  const save = useMutation({ mutationFn: saveAdminAccountSettings, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "account-settings"] }) });
  const setList = (key: string, value: string) => setDraft((prev) => ({ ...prev, [key]: listFromText(value) }));
  const getList = (key: string) => Array.isArray(draft[key]) ? draft[key].join("\n") : "";
  const emailRule = (draft.emailRuleSettings || {}) as Record<string, any>;
  const sendLimit = (draft.sendMailLimitConfig || {}) as Record<string, any>;
  const dirty = Boolean(data) && JSON.stringify(draft) !== JSON.stringify(data);
  return <SettingsCard title="账号配置" description="将常用账号策略从 JSON 拆成表单，列表字段每行一项。" loading={isLoading} error={error?.message} onSave={() => save.mutate(draft)} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty}><div className="grid gap-4 lg:grid-cols-2"><FieldArea label="地址黑名单" value={getList("blockList")} onChange={(v) => setList("blockList", v)} /><FieldArea label="发件地址黑名单" value={getList("sendBlockList")} onChange={(v) => setList("sendBlockList", v)} /><FieldArea label="免发信限制地址" value={getList("noLimitSendAddressList")} onChange={(v) => setList("noLimitSendAddressList", v)} /><FieldArea label="已验证发件地址" value={getList("verifiedAddressList")} onChange={(v) => setList("verifiedAddressList", v)} /><FieldArea label="来源邮箱黑名单" value={getList("fromBlockList")} onChange={(v) => setList("fromBlockList", v)} /><div className="space-y-4 rounded-xl border bg-slate-50/70 p-4 dark:bg-slate-900/40"><Toggle label="禁止接收未知地址邮件" checked={Boolean(emailRule.blockReceiveUnknowAddressEmail)} onChange={(checked) => setDraft((prev) => ({ ...prev, emailRuleSettings: { ...(prev.emailRuleSettings || {}), blockReceiveUnknowAddressEmail: checked } }))} /><NumberField label="每日发信限制" value={Number(sendLimit.dailyLimit ?? 100)} onChange={(v) => setDraft((prev) => ({ ...prev, sendMailLimitConfig: { ...(prev.sendMailLimitConfig || {}), dailyEnabled: true, dailyLimit: v } }))} /><NumberField label="每月发信限制" value={Number(sendLimit.monthlyLimit ?? 3000)} onChange={(v) => setDraft((prev) => ({ ...prev, sendMailLimitConfig: { ...(prev.sendMailLimitConfig || {}), monthlyEnabled: true, monthlyLimit: v } }))} /></div></div></SettingsCard>;
}
function WebhookSettingsForm() {
  const queryClient = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["admin", "webhook-settings"], queryFn: fetchAdminWebhookSettings, retry: false });
  const [enabled, setEnabled] = useState(false);
  const [webhooks, setWebhooks] = useState("");
  useEffect(() => { if (data) { setEnabled(Boolean(data.enabled)); setWebhooks(textFromList(data.webhooks)); } }, [data]);
  const dirty = data ? (enabled !== Boolean(data.enabled) || webhooks !== textFromList(data.webhooks)) : false;
  const save = useMutation({ mutationFn: () => saveAdminWebhookSettings({ enabled, webhooks: listFromText(webhooks) }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "webhook-settings"] }) });
  return <SettingsCard title="Webhook 设置" description="通用 Webhook 地址，每行一个。" error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty}><Toggle label="启用 Webhook" checked={enabled} onChange={setEnabled} /><FieldArea label="Webhook 列表" value={webhooks} onChange={setWebhooks} placeholder="https://example.com/webhook" /></SettingsCard>;
}
function MailWebhookSettingsForm() {
  const queryClient = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["admin", "mail-webhook-settings"], queryFn: fetchAdminMailWebhookSettings, retry: false });
  const [enabled, setEnabled] = useState(false);
  const [webhooks, setWebhooks] = useState("");
  const [raw, setRaw] = useState<Record<string, unknown>>({});
  useEffect(() => { if (data) { setRaw(data); setEnabled(Boolean(data.enabled)); setWebhooks(textFromList(data.webhooks)); } }, [data]);
  const dirty = data ? (enabled !== Boolean(data.enabled) || webhooks !== textFromList(data.webhooks)) : false;
  const payload = () => ({ ...raw, enabled, webhooks: listFromText(webhooks) });
  const save = useMutation({ mutationFn: () => saveAdminMailWebhookSettings(payload()), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "mail-webhook-settings"] }) });
  const test = useMutation({ mutationFn: () => testAdminMailWebhookSettings(payload()) });
  return <SettingsCard title="邮件 Webhook" description="用于邮件事件推送，可保存后直接测试。" error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty} actionFeedback={{ success: test.isSuccess, successMessage: "Webhook 测试成功", error: test.error?.message }} extraActions={<Button variant="outline" disabled={test.isPending} onClick={() => test.mutate()}><Play className="h-4 w-4" /> {test.isPending ? "测试中..." : "测试 Webhook"}</Button>}><Toggle label="启用邮件 Webhook" checked={enabled} onChange={setEnabled} /><FieldArea label="Webhook 地址" value={webhooks} onChange={setWebhooks} placeholder="https://example.com/webhook" /></SettingsCard>;
}

function SenderAccessPanel() {
  const queryClient = useQueryClient();
  const [addressFilter, setAddressFilter] = useState("");
  const [addressDraft, setAddressDraft] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const list = useQuery({
    queryKey: ["admin", "address-senders", page, pageSize, addressFilter],
    queryFn: () => fetchAdminAddressSenders(pageSize, (page - 1) * pageSize, addressFilter),
    retry: false,
  });
  useEffect(() => {
    const nextCount = Number(list.data?.count ?? 0);
    if (page === 1 || nextCount > 0) setTotal(nextCount);
  }, [list.data?.count, page]);
  const update = useMutation({ mutationFn: updateAdminAddressSender, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "address-senders"] }) });
  const del = useMutation({ mutationFn: deleteAdminAddressSender, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "address-senders"] }) });
  const applyFilter = () => { setPage(1); setAddressFilter(addressDraft.trim()); };
  return (
    <Card className="overflow-hidden rounded-lg shadow-none">
      <AdminPanelHeader
        icon={Shield}
        title="发件权限"
        description="管理地址发信权限、启用状态和余额。"
        count={total}
        countLabel="发件来源"
        actions={
          <form className="flex w-full min-w-0 gap-2 sm:w-auto" onSubmit={(event) => { event.preventDefault(); applyFilter(); }}>
            <Input aria-label="筛选发件来源" value={addressDraft} onChange={(event) => setAddressDraft(event.target.value)} placeholder="按地址筛选" className="min-w-0 sm:w-56" />
            <Button type="submit" variant="outline"><Search className="size-4" />筛选</Button>
            {(addressFilter || addressDraft) && <Button type="button" variant="ghost" onClick={() => { setAddressDraft(""); setAddressFilter(""); setPage(1); }}>清除</Button>}
          </form>
        }
      />
      <CardContent className="p-0">
        {(list.error || update.error || del.error) && <div className="p-4"><ErrorBox message={(list.error || update.error || del.error)?.message || "发件权限操作失败"} /></div>}
        <div className="p-3 sm:hidden"><TableScrollHint /></div>
        <div className="overflow-x-auto">
          <Table className="min-w-[760px]"><TableHeader><TableRow><TableHead>ID</TableHead><TableHead>地址</TableHead><TableHead>启用</TableHead><TableHead>余额</TableHead><TableHead>更新</TableHead><TableHead>操作</TableHead></TableRow></TableHeader><TableBody>{list.data?.results?.map((row: any) => <SenderRow key={row.id} row={row} saving={update.isPending} onSave={(payload) => update.mutate(payload)} onDelete={(id) => del.mutate(id)} />)}</TableBody></Table>
          {list.isLoading && <LoadingText />}
          {!list.isLoading && !list.error && !list.data?.results?.length && <EmptyText text={addressFilter ? "没有匹配的发件来源" : "暂无发件来源"} />}
        </div>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </CardContent>
    </Card>
  );
}
function SenderRow({ row, saving, onSave, onDelete }: { row: any; saving?: boolean; onSave: (p: any) => void; onDelete: (id: number) => void }) {
  const [enabled, setEnabled] = useState(Boolean(row.enabled));
  const [balance, setBalance] = useState(Number(row.balance || 0));
  const dirty = enabled !== Boolean(row.enabled) || balance !== Number(row.balance || 0);
  return (
    <TableRow data-settings-dirty={dirty ? "true" : undefined}>
      <TableCell className="font-mono text-muted-foreground">#{row.id}</TableCell>
      <TableCell className="font-medium">{row.address}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Switch checked={enabled} onCheckedChange={setEnabled} />
          <span className="text-xs text-muted-foreground">{enabled ? "已启用" : "已停用"}</span>
        </div>
      </TableCell>
      <TableCell>
        <Input className="h-8 w-28" type="number" value={balance} onChange={(e) => setBalance(Number(e.target.value))} />
      </TableCell>
      <TableCell className="text-muted-foreground">{formatDate(row.updated_at)}</TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={dirty ? "default" : "outline"} disabled={!dirty || saving} onClick={() => onSave({ address_id: row.id, address: row.address, enabled, balance })}>{saving && dirty ? "保存中..." : dirty ? "保存" : "已保存"}</Button>
          <ConfirmButton title="删除发件来源" description={`确认删除 ${row.address}？`} onConfirm={() => onDelete(row.id)}>删除</ConfirmButton>
        </div>
      </TableCell>
    </TableRow>
  );
}

function UserSettingsForm() {
  const commonMail = ["gmail.com", "163.com", "126.com", "qq.com", "outlook.com", "hotmail.com", "icloud.com", "yahoo.com", "foxmail.com"];
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "user-settings"], queryFn: fetchAdminUserSettings, retry: false });
  const [draft, setDraft] = useState<Record<string, any>>({ enable: false, enableMailVerify: false, verifyMailSender: "", enableMailAllowList: false, mailAllowList: commonMail, maxAddressCount: 5, enableEmailCheckRegex: false, emailCheckRegex: "" });
  useEffect(() => { if (data) setDraft((prev) => ({ ...prev, ...data })); }, [data]);
  const dirty = data ? JSON.stringify(draft) !== JSON.stringify({ ...draft, ...data }) : false;
  const save = useMutation({ mutationFn: () => saveAdminUserSettings({ ...draft, maxAddressCount: Number(draft.maxAddressCount || 0) }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "user-settings"] }) });
  return <SettingsCard title="用户设置" description="用户注册、邮箱验证、邮箱白名单和地址数量限制。" loading={isLoading} error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty}><div className="grid gap-4 xl:grid-cols-2"><Toggle label="启用用户注册" checked={Boolean(draft.enable)} onChange={(checked) => setDraft((p) => ({ ...p, enable: checked }))} /><Toggle label="启用邮箱验证" checked={Boolean(draft.enableMailVerify)} onChange={(checked) => setDraft((p) => ({ ...p, enableMailVerify: checked }))} /></div><Field label="验证邮件发件邮箱"><Input disabled={!draft.enableMailVerify} value={String(draft.verifyMailSender || "")} onChange={(e) => setDraft((p) => ({ ...p, verifyMailSender: e.target.value }))} placeholder="verify@example.com" /></Field><div className="grid gap-4 xl:grid-cols-2"><Toggle label="启用邮箱后缀白名单" checked={Boolean(draft.enableMailAllowList)} onChange={(checked) => setDraft((p) => ({ ...p, enableMailAllowList: checked }))} /><Field label="最大地址数量"><Input type="number" min={0} value={Number(draft.maxAddressCount || 0)} onChange={(e) => setDraft((p) => ({ ...p, maxAddressCount: Number(e.target.value) }))} /></Field></div><TagListField label="允许注册的邮箱后缀" values={draft.mailAllowList || []} onChange={(values) => setDraft((p) => ({ ...p, mailAllowList: values }))} disabled={!draft.enableMailAllowList} placeholder="gmail.com" /><Toggle label="启用邮箱正则校验" checked={Boolean(draft.enableEmailCheckRegex)} onChange={(checked) => setDraft((p) => ({ ...p, enableEmailCheckRegex: checked }))} /><Field label="邮箱校验正则"><Input disabled={!draft.enableEmailCheckRegex} value={String(draft.emailCheckRegex || "")} onChange={(e) => setDraft((p) => ({ ...p, emailCheckRegex: e.target.value }))} placeholder="^[^@]+@example\.com$" /></Field></SettingsCard>;
}

function TagListField({ label, values, onChange, placeholder, disabled }: { label: string; values: string[]; onChange: (values: string[]) => void; placeholder?: string; disabled?: boolean }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const nextItems = draft.split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean);
    if (!nextItems.length) return;
    onChange(Array.from(new Set([...values, ...nextItems])));
    setDraft("");
  };
  return <div className="flex flex-col gap-2"><div className="flex items-center justify-between gap-3 text-sm font-medium text-slate-700 dark:text-slate-200"><span>{label}</span><span className="text-xs font-normal tabular-nums text-muted-foreground">{values.length} 项</span></div><div className="flex gap-2"><Input disabled={disabled} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} placeholder={placeholder || "输入后按 Enter 添加"} /><Button type="button" variant="outline" disabled={disabled || !draft.trim()} onClick={add}>添加</Button></div><div className="flex min-h-10 flex-wrap gap-2 rounded-lg border bg-slate-50/70 p-2 dark:bg-slate-900/40">{values.length ? values.map((item) => <Badge key={item} variant="secondary" className="gap-1 rounded-md px-2 py-1 font-mono text-xs">{item}<button type="button" aria-label={`删除 ${item}`} className="ml-1 grid size-4 place-items-center rounded text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-950/35" onClick={() => onChange(values.filter((value) => value !== item))}><X className="size-3" /></button></Badge>) : <span className="px-2 py-1 text-xs text-muted-foreground">暂无条目</span>}</div></div>;
}

function IpBlacklistForm() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "ip-blacklist"], queryFn: fetchAdminIpBlacklistSettings, retry: false });
  const [draft, setDraft] = useState<Record<string, any>>({ enabled: false, blacklist: [], asnBlacklist: [], fingerprintBlacklist: [], enableWhitelist: false, whitelist: [], enableDailyLimit: false, dailyRequestLimit: 1000 });
  useEffect(() => { if (data) setDraft({ enabled: false, blacklist: [], asnBlacklist: [], fingerprintBlacklist: [], enableWhitelist: false, whitelist: [], enableDailyLimit: false, dailyRequestLimit: 1000, ...data }); }, [data]);
  const dirty = data ? JSON.stringify(draft) !== JSON.stringify({ enabled: false, blacklist: [], asnBlacklist: [], fingerprintBlacklist: [], enableWhitelist: false, whitelist: [], enableDailyLimit: false, dailyRequestLimit: 1000, ...data }) : false;
  const save = useMutation({ mutationFn: () => saveAdminIpBlacklistSettings({ ...draft, dailyRequestLimit: Number(draft.dailyRequestLimit || 1000) }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "ip-blacklist"] }) });
  const setList = (key: string, values: string[]) => setDraft((prev) => ({ ...prev, [key]: values }));
  return <SettingsCard title="IP 风控" description="使用开关、选择/标签输入维护 IP、ASN、指纹黑名单、白名单和每日限制。" loading={isLoading} error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty}><Alert><AlertTitle>规则说明</AlertTitle><AlertDescription>支持纯文本和正则片段。白名单优先生效；每日限制开启后会按 IP 控制请求量。</AlertDescription></Alert><div className="grid gap-4 xl:grid-cols-2"><Toggle label="启用 IP 白名单" checked={Boolean(draft.enableWhitelist)} onChange={(checked) => setDraft((p) => ({ ...p, enableWhitelist: checked }))} /><Toggle label="启用 IP 黑名单" checked={Boolean(draft.enabled)} onChange={(checked) => setDraft((p) => ({ ...p, enabled: checked }))} /></div><TagListField label="IP 白名单" values={draft.whitelist || []} onChange={(values) => setList("whitelist", values)} disabled={!draft.enableWhitelist} placeholder="例如 192.168.1 或 ^10\.0\.0\.5$" /><TagListField label="IP 黑名单" values={draft.blacklist || []} onChange={(values) => setList("blacklist", values)} disabled={!draft.enabled} placeholder="例如 192.168.1 或 ^10\.0\.0\.5$" /><TagListField label="ASN 黑名单" values={draft.asnBlacklist || []} onChange={(values) => setList("asnBlacklist", values)} disabled={!draft.enabled} placeholder="例如 4134" /><TagListField label="指纹黑名单" values={draft.fingerprintBlacklist || []} onChange={(values) => setList("fingerprintBlacklist", values)} disabled={!draft.enabled} placeholder="输入浏览器/设备指纹" /><div className="grid gap-4 xl:grid-cols-2"><Toggle label="启用每日请求限制" checked={Boolean(draft.enableDailyLimit)} onChange={(checked) => setDraft((p) => ({ ...p, enableDailyLimit: checked }))} /><Field label="每日请求上限"><Input type="number" min={1} max={1000000} disabled={!draft.enableDailyLimit} value={Number(draft.dailyRequestLimit || 1000)} onChange={(e) => setDraft((p) => ({ ...p, dailyRequestLimit: Number(e.target.value) }))} /></Field></div></SettingsCard>;
}

function AiExtractForm() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "ai-extract"], queryFn: fetchAdminAiExtractSettings, retry: false });
  const [draft, setDraft] = useState<Record<string, any>>({ enableAllowList: false, allowList: [] });
  useEffect(() => { if (data) setDraft({ enableAllowList: false, allowList: [], ...data }); }, [data]);
  const dirty = data ? JSON.stringify(draft) !== JSON.stringify({ enableAllowList: false, allowList: [], ...data }) : false;
  const save = useMutation({ mutationFn: () => saveAdminAiExtractSettings(draft), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "ai-extract"] }) });
  return <SettingsCard title="AI 提取" description="配置 AI 提取允许列表。开启后仅允许列表内邮箱触发 AI 提取。" loading={isLoading} error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty}><Toggle label="启用允许列表" checked={Boolean(draft.enableAllowList)} onChange={(checked) => setDraft((p) => ({ ...p, enableAllowList: checked }))} />{!draft.enableAllowList && <Alert><AlertTitle>当前未限制</AlertTitle><AlertDescription>关闭允许列表时，AI Extract 不按邮箱白名单限制。</AlertDescription></Alert>}{draft.enableAllowList && <Alert variant="warning"><AlertTitle>允许列表已开启</AlertTitle><AlertDescription>只有下面列表中的邮箱地址会启用 AI 提取。</AlertDescription></Alert>}<TagListField label="允许 AI 提取的邮箱" values={draft.allowList || []} onChange={(values) => setDraft((p) => ({ ...p, allowList: values }))} disabled={!draft.enableAllowList} placeholder="user@example.com" /></SettingsCard>;
}

type OAuth2Item = Record<string, any>;
const oauth2Templates: Record<string, Partial<OAuth2Item>> = {
  github: { authorizationURL: "https://github.com/login/oauth/authorize", accessTokenURL: "https://github.com/login/oauth/access_token", accessTokenFormat: "json", userInfoURL: "https://api.github.com/user", userEmailKey: "email", scope: "user:email" },
  linuxdo: { authorizationURL: "https://connect.linux.do/oauth2/authorize", accessTokenURL: "https://connect.linux.do/oauth2/token", accessTokenFormat: "urlencoded", userInfoURL: "https://connect.linux.do/api/user", userEmailKey: "id", scope: "user", enableEmailFormat: true, userEmailFormat: "^(.+)$", userEmailReplace: "linux_do_$1@oauth.linux.do" },
  authentik: { authorizationURL: "https://yourdomain/application/o/authorize/", accessTokenURL: "https://yourdomain/application/o/token/", accessTokenFormat: "urlencoded", userInfoURL: "https://yourdomain/application/o/userinfo/", userEmailKey: "email", scope: "email openid" },
  custom: {},
};

function Oauth2SettingsForm() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "oauth2-settings"], queryFn: fetchAdminOauth2Settings, retry: false });
  const [items, setItems] = useState<OAuth2Item[]>([]);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("github");
  useEffect(() => { if (Array.isArray(data)) setItems(data); }, [data]);
  const dirty = Array.isArray(data) ? JSON.stringify(items) !== JSON.stringify(data) : items.length > 0;
  const save = useMutation({ mutationFn: () => saveAdminOauth2Settings(items), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "oauth2-settings"] }) });
  const update = (index: number, patch: Partial<OAuth2Item>) => setItems((prev) => prev.map((item, i) => i === index ? { ...item, ...patch } : item));
  const add = () => { const template = oauth2Templates[newType] || {}; setItems((prev) => [...prev, { name: newName.trim() || newType, icon: "", clientID: "", clientSecret: "", authorizationURL: "", accessTokenURL: "", accessTokenFormat: "json", userInfoURL: "", redirectURL: typeof window !== "undefined" ? `${window.location.origin}/user/oauth2/callback` : "/user/oauth2/callback", logoutURL: "", scope: "", userEmailKey: "", enableEmailFormat: false, userEmailFormat: "", userEmailReplace: "", enableMailAllowList: false, mailAllowList: [], ...template }]); setNewName(""); };
  return <SettingsCard title="OAuth2 设置" description="用表单维护第三方登录提供方，Access Token 格式使用选择框。" loading={isLoading} error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty} extraActions={<Button variant="outline" onClick={add}>添加 OAuth2</Button>}><div className="grid gap-3 rounded-2xl border bg-slate-50/70 p-3 dark:bg-slate-900/40 md:grid-cols-[1fr_180px]"><Field label="新 OAuth2 名称"><Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Github / Linux Do / Authentik" /></Field><Field label="类型模板"><Select value={newType} onValueChange={setNewType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="github">Github</SelectItem><SelectItem value="linuxdo">Linux Do</SelectItem><SelectItem value="authentik">Authentik</SelectItem><SelectItem value="custom">Custom</SelectItem></SelectContent></Select></Field></div><div className="space-y-4">{items.map((item, index) => <Card key={`${item.name}-${index}`} className="border-slate-200/70"><CardHeader className="pb-3"><div className="flex items-center justify-between gap-3"><div><CardTitle className="text-base">{item.name || `OAuth2 #${index + 1}`}</CardTitle><CardDescription>{item.authorizationURL || "未配置授权地址"}</CardDescription></div><ConfirmButton title="删除 OAuth2" description={`确认删除 ${item.name || `OAuth2 #${index + 1}`}？`} onConfirm={() => setItems((prev) => prev.filter((_, i) => i !== index))}>删除</ConfirmButton></div></CardHeader><CardContent className="grid gap-3 md:grid-cols-2"><Field label="名称"><Input value={item.name || ""} onChange={(e) => update(index, { name: e.target.value })} /></Field><Field label="Client ID"><Input value={item.clientID || ""} onChange={(e) => update(index, { clientID: e.target.value })} /></Field><Field label="Client Secret"><Input value={item.clientSecret || ""} onChange={(e) => update(index, { clientSecret: e.target.value })} /></Field><Field label="Access Token 格式"><Select value={item.accessTokenFormat || "json"} onValueChange={(value) => update(index, { accessTokenFormat: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="json">json</SelectItem><SelectItem value="urlencoded">urlencoded</SelectItem></SelectContent></Select></Field><Field label="Authorization URL"><Input value={item.authorizationURL || ""} onChange={(e) => update(index, { authorizationURL: e.target.value })} /></Field><Field label="Access Token URL"><Input value={item.accessTokenURL || ""} onChange={(e) => update(index, { accessTokenURL: e.target.value })} /></Field><Field label="User Info URL"><Input value={item.userInfoURL || ""} onChange={(e) => update(index, { userInfoURL: e.target.value })} /></Field><Field label="User Email Key"><Input value={item.userEmailKey || ""} onChange={(e) => update(index, { userEmailKey: e.target.value })} placeholder="email / $[0].email" /></Field><Field label="Redirect URL"><Input value={item.redirectURL || ""} onChange={(e) => update(index, { redirectURL: e.target.value })} /></Field><Field label="Scope"><Input value={item.scope || ""} onChange={(e) => update(index, { scope: e.target.value })} /></Field><Field label="Logout URL"><Input value={item.logoutURL || ""} onChange={(e) => update(index, { logoutURL: e.target.value })} /></Field><div className="space-y-3"><Toggle label="启用邮箱格式转换" checked={Boolean(item.enableEmailFormat)} onChange={(checked) => update(index, { enableEmailFormat: checked })} /><Toggle label="启用邮箱白名单" checked={Boolean(item.enableMailAllowList)} onChange={(checked) => update(index, { enableMailAllowList: checked })} /></div>{item.enableEmailFormat && <Field label="邮箱匹配正则"><Input value={item.userEmailFormat || ""} onChange={(e) => update(index, { userEmailFormat: e.target.value })} placeholder="^(.+)@old\.com$" /></Field>}{item.enableEmailFormat && <Field label="邮箱替换模板"><Input value={item.userEmailReplace || ""} onChange={(e) => update(index, { userEmailReplace: e.target.value })} placeholder="$1@new.com" /></Field>}<div className="md:col-span-2"><TagListField label="邮箱白名单" values={item.mailAllowList || []} onChange={(values) => update(index, { mailAllowList: values })} disabled={!item.enableMailAllowList} placeholder="example.com 或 user@example.com" /></div><div className="md:col-span-2"><FieldArea label="图标 SVG（可选）" value={item.icon || ""} onChange={(value) => update(index, { icon: value })} placeholder="可信 SVG 字符串" /></div></CardContent></Card>)}{!items.length && <EmptyText text="暂无 OAuth2 配置，填写名称并点击添加。" />}</div></SettingsCard>;
}

function MaintenancePanel() {
  const queryClient = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["admin", "auto-cleanup"], queryFn: fetchAdminAutoCleanup, retry: false });
  const [draft, setDraft] = useState<Record<string, any>>({ enabled: false, days: 30 });
  const [cleanType, setCleanType] = useState("mails");
  const [cleanDays, setCleanDays] = useState(30);
  useEffect(() => { if (data) setDraft(data); }, [data]);
  const dirty = data ? JSON.stringify(draft) !== JSON.stringify(data) : false;
  const save = useMutation({ mutationFn: () => saveAdminAutoCleanup(draft), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "auto-cleanup"] }) });
  const run = useMutation({ mutationFn: () => runAdminCleanup(cleanType, cleanDays) });
  return <SettingsCard title="维护 / 自动清理" description="配置自动清理策略，也可以手动执行一次清理。" error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty} actionFeedback={{ success: run.isSuccess, successMessage: "清理任务已执行", error: run.error?.message }} extraActions={<ConfirmButton title="立即执行清理" description={`确认清理 ${cleanDays} 天前的 ${cleanType} 数据？该操作可能无法撤销。`} variant="outline" size="default" onConfirm={() => run.mutate()}><Play className="h-4 w-4" /> {run.isPending ? "执行中..." : "立即清理"}</ConfirmButton>}><div className="grid gap-4 lg:grid-cols-2"><Toggle label="启用自动清理" checked={Boolean(draft.enabled)} onChange={(checked) => setDraft((p) => ({ ...p, enabled: checked }))} /><NumberField label="保留天数" value={Number(draft.days ?? 30)} onChange={(v) => setDraft((p) => ({ ...p, days: v }))} /><Field label="清理类型"><Select value={cleanType} onValueChange={setCleanType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="mails">收件 mails</SelectItem><SelectItem value="sendbox">发件 sendbox</SelectItem><SelectItem value="all">全部 all</SelectItem></SelectContent></Select></Field><NumberField label="手动清理天数" value={cleanDays} onChange={setCleanDays} /></div></SettingsCard>;
}

function DatabaseManagerPanel() {
  const [action, setAction] = useState("version");
  const version = useQuery({ queryKey: ["admin", "db-version"], queryFn: fetchAdminDbVersion, retry: false });
  const init = useMutation({ mutationFn: initializeAdminDb, onSuccess: () => version.refetch() });
  const migrate = useMutation({ mutationFn: migrateAdminDb, onSuccess: () => version.refetch() });
  return (
    <Card className="overflow-hidden rounded-lg shadow-none">
      <AdminPanelHeader icon={ServerCog} title="数据库管理" description="查看数据库版本，并执行初始化或迁移操作。" />
      <CardContent className="p-0">
        <div className="border-b bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-900/35">
          <Field label="数据库操作">
            <Select value={action} onValueChange={setAction}>
              <SelectTrigger className="max-w-sm"><SelectValue /></SelectTrigger>
              <SelectContent><SelectGroup><SelectLabel className="normal-case tracking-normal">选择操作</SelectLabel><SelectItem value="version">查看数据库版本</SelectItem><SelectItem value="initialize">初始化数据库</SelectItem><SelectItem value="migrate">执行数据库迁移</SelectItem></SelectGroup></SelectContent>
            </Select>
          </Field>
        </div>
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          {version.error && <ErrorBox message={version.error.message} />}
          {action === "version" && <InfoPanel title="当前数据库版本">{version.isLoading ? <LoadingText /> : <JsonPreview data={version.data || {}} />}</InfoPanel>}
          {action === "initialize" && <Alert variant="warning"><AlertTitle>初始化数据库</AlertTitle><AlertDescription>该操作会创建或重置必要表结构。执行前请确认已有备份。</AlertDescription></Alert>}
          {action === "migrate" && <Alert><AlertTitle>数据库迁移</AlertTitle><AlertDescription>按 Worker 当前版本执行迁移脚本，适合升级后使用。</AlertDescription></Alert>}
          <div className="flex flex-wrap gap-2">
            {action === "version" && <Button variant="outline" onClick={() => version.refetch()}><RefreshCw className="h-4 w-4" />刷新版本</Button>}
            {action === "initialize" && <ConfirmButton title="初始化数据库" description="确认初始化数据库？请确保已备份重要数据。" variant="outline" size="default" onConfirm={() => init.mutate()}><Database className="h-4 w-4" />初始化数据库</ConfirmButton>}
            {action === "migrate" && <ConfirmButton title="执行数据库迁移" description="确认执行数据库迁移？建议先确认当前数据库已有备份。" size="default" onConfirm={() => migrate.mutate()}><Wand2 className="h-4 w-4" />{migrate.isPending ? "迁移中..." : "执行迁移"}</ConfirmButton>}
          </div>
          {init.isSuccess && <SuccessText>初始化完成</SuccessText>}
          {migrate.isSuccess && <SuccessText>迁移完成</SuccessText>}
          {init.isError && <ErrorBox message={init.error.message} />}
          {migrate.isError && <ErrorBox message={migrate.error.message} />}
        </div>
      </CardContent>
    </Card>
  );
}

function TelegramPanel() {
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ["admin", "telegram-status"], queryFn: fetchAdminTelegramStatus, retry: false, enabled: false });
  const { data, error } = useQuery({ queryKey: ["admin", "telegram-settings"], queryFn: fetchAdminTelegramSettings, retry: false });
  const [draft, setDraft] = useState<Record<string, any>>({ enableAllowList: false, allowList: [], enableGlobalMailPush: false, globalMailPushList: [], miniAppUrl: "" });
  useEffect(() => { if (data) setDraft((prev) => ({ ...prev, ...data })); }, [data]);
  const dirty = data ? JSON.stringify(draft) !== JSON.stringify({ ...draft, ...data }) : false;
  const save = useMutation({ mutationFn: () => saveAdminTelegramSettings(draft), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "telegram-settings"] }) });
  const init = useMutation({ mutationFn: initAdminTelegram });
  return <SettingsCard title="Telegram" description="配置 Telegram 白名单、全局推送和 Mini App。" error={error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty} actionFeedback={{ success: init.isSuccess, successMessage: "Telegram Webhook 初始化完成", error: init.error?.message }} extraActions={<><ConfirmButton title="初始化 Telegram Webhook" description="确认初始化 Telegram Webhook？" variant="outline" size="default" onConfirm={() => init.mutate()}><Play className="h-4 w-4" /> 初始化 Webhook</ConfirmButton><Button variant="outline" onClick={() => status.refetch()}><RefreshCw className="h-4 w-4" /> 查看状态</Button></>}><div className="grid gap-4 xl:grid-cols-2"><Toggle label="启用 Telegram 白名单" checked={Boolean(draft.enableAllowList)} onChange={(checked) => setDraft((p) => ({ ...p, enableAllowList: checked }))} /><Toggle label="启用全局邮件推送" checked={Boolean(draft.enableGlobalMailPush)} onChange={(checked) => setDraft((p) => ({ ...p, enableGlobalMailPush: checked }))} /></div><TagListField label="Telegram 白名单用户 ID" values={draft.allowList || []} onChange={(values) => setDraft((p) => ({ ...p, allowList: values }))} disabled={!draft.enableAllowList} placeholder="Telegram User ID" /><TagListField label="全局推送 Telegram 用户 ID" values={draft.globalMailPushList || []} onChange={(values) => setDraft((p) => ({ ...p, globalMailPushList: values }))} disabled={!draft.enableGlobalMailPush} placeholder="Telegram User ID" /><Field label="Mini App URL"><Input value={String(draft.miniAppUrl || "")} onChange={(e) => setDraft((p) => ({ ...p, miniAppUrl: e.target.value }))} placeholder="https://..." /></Field>{(status.data || status.error) && <InfoPanel title="Telegram 状态"><JsonPreview data={status.error ? { error: status.error.message } : status.data} /></InfoPanel>}</SettingsCard>;
}

function AdminSendMailPanel() {
  const queryClient = useQueryClient();
  const [fromName, setFromName] = useState("");
  const [fromMail, setFromMail] = useState("");
  const [toName, setToName] = useState("");
  const [toMail, setToMail] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [isHtml, setIsHtml] = useState(false);
  const [useBinding, setUseBinding] = useState(false);
  const send = useMutation({
    mutationFn: () => {
      const from = fromName.trim() ? { email: fromMail.trim(), name: fromName.trim() } : fromMail.trim();
      if (useBinding) return sendMailByAdminBinding({ from, to: [toName.trim() ? `${toName.trim()} <${toMail.trim()}>` : toMail.trim()], subject: subject.trim(), ...(isHtml ? { html: content } : { text: content }) });
      return sendMailByAdmin({ from_name: fromName, from_mail: fromMail.trim(), to_name: toName, to_mail: toMail.trim(), subject: subject.trim(), content, is_html: isHtml });
    },
    onSuccess: async () => { setToMail(""); setToName(""); setSubject(""); setContent(""); await queryClient.invalidateQueries({ queryKey: ["admin", "sendbox"] }); await queryClient.invalidateQueries({ queryKey: ["sendbox"] }); },
  });
  const hasDraft = Boolean(toName.trim() || toMail.trim() || subject.trim() || content);
  return (
    <Card data-settings-dirty={hasDraft ? "true" : undefined} className="overflow-hidden rounded-lg shadow-none">
      <AdminPanelHeader icon={Send} title="管理员发信" description="从后台直接发送邮件，并选择普通接口或 SEND_MAIL Binding。" />
      <CardContent className="p-0">
        <form onSubmit={(event) => { event.preventDefault(); if (!send.isPending && fromMail.trim() && toMail.trim() && subject.trim() && content) send.mutate(); }}>
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="发件人名称"><Input value={fromName} onChange={(event) => setFromName(event.target.value)} placeholder="系统通知" /></Field>
              <Field label="发件邮箱"><Input value={fromMail} onChange={(event) => setFromMail(event.target.value)} placeholder="sender@example.com" type="email" /></Field>
              <Field label="收件人名称"><Input value={toName} onChange={(event) => setToName(event.target.value)} placeholder="可选" /></Field>
              <Field label="收件邮箱"><Input value={toMail} onChange={(event) => setToMail(event.target.value)} placeholder="user@example.com" type="email" /></Field>
            </div>
            <Field label="主题"><Input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="邮件主题" /></Field>
            <FieldArea label="邮件内容" value={content} onChange={setContent} placeholder={isHtml ? "HTML 内容" : "纯文本内容"} />
            <div className="grid gap-3 rounded-lg border bg-slate-50/60 px-4 dark:bg-slate-900/35 md:grid-cols-2"><Toggle label="以 HTML 发送" checked={isHtml} onChange={setIsHtml} /><Toggle label="使用 SEND_MAIL Binding 直发" checked={useBinding} onChange={setUseBinding} /></div>
            <Alert><AlertTitle>发送说明</AlertTitle><AlertDescription>如果发送成功但对方没有收到，请检查 Worker 是否配置 Resend、SMTP 或 SEND_MAIL，以及发件域名是否允许。</AlertDescription></Alert>
            {send.isSuccess && <SuccessText>发送成功，已刷新发件箱</SuccessText>}
            {send.isError && <ErrorBox message={send.error.message} />}
          </div>
          <div className="flex items-center border-t bg-white/95 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950 sm:px-6">
            <Button type="submit" disabled={send.isPending || !fromMail.trim() || !toMail.trim() || !subject.trim() || !content}><Send className="h-4 w-4" />{send.isPending ? "发送中..." : "发送邮件"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function RoleAddressConfigForm() {
  const queryClient = useQueryClient();
  const roles = useQuery({ queryKey: ["admin", "user-roles"], queryFn: fetchAdminUserRoles, retry: false });
  const config = useQuery({ queryKey: ["admin", "role-address-config"], queryFn: fetchAdminRoleAddressConfig, retry: false });
  const [rows, setRows] = useState<Array<{ role: string; maxAddressCount: string }>>([]);
  useEffect(() => { if (roles.data && config.data) { const cfg = config.data.configs || {}; setRows(roles.data.map((r) => ({ role: r.role, maxAddressCount: cfg[r.role]?.maxAddressCount == null ? "" : String(cfg[r.role]?.maxAddressCount) }))); } }, [roles.data, config.data]);
  const currentConfigs = () => { const configs: Record<string, { maxAddressCount?: number }> = {}; rows.forEach((r) => { if (r.maxAddressCount !== "") configs[r.role] = { maxAddressCount: Number(r.maxAddressCount) }; }); return configs; };
  const dirty = config.data ? JSON.stringify(currentConfigs()) !== JSON.stringify(config.data.configs || {}) : false;
  const save = useMutation({ mutationFn: () => saveAdminRoleAddressConfig(currentConfigs()), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "role-address-config"] }) });
  return <SettingsCard title="角色地址配置" description="表单化配置每个用户角色最多可绑定的邮箱数量。" loading={roles.isLoading || config.isLoading} error={roles.error?.message || config.error?.message} onSave={() => save.mutate()} saving={save.isPending} saved={save.isSuccess} saveError={save.error?.message} dirty={dirty}><TableScrollHint /><div className="overflow-x-auto rounded-2xl border bg-white shadow-sm dark:bg-slate-950"><Table className="min-w-[520px]"><TableHeader><TableRow><TableHead>角色</TableHead><TableHead>最大地址数</TableHead></TableRow></TableHeader><TableBody>{rows.map((row, index) => <TableRow key={row.role}><TableCell><Badge variant="secondary">{row.role}</Badge></TableCell><TableCell><Input className="max-w-48" type="number" min={0} placeholder="不配置" value={row.maxAddressCount} onChange={(e) => setRows((prev) => prev.map((item, i) => i === index ? { ...item, maxAddressCount: e.target.value } : item))} /></TableCell></TableRow>)}</TableBody></Table>{!rows.length && <EmptyText text="暂无角色，请先在 Worker 配置 USER_ROLES。" />}</div></SettingsCard>;
}

function UserManagementPanel() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [queryDraft, setQueryDraft] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const users = useQuery({ queryKey: ["admin", "users", page, pageSize, query], queryFn: () => fetchAdminUsers(pageSize, (page - 1) * pageSize, query), retry: false });
  const roles = useQuery({ queryKey: ["admin", "user-roles"], queryFn: fetchAdminUserRoles, retry: false });
  const create = useMutation({ mutationFn: async () => createAdminUser({ email: email.trim(), password: await hashPassword(password) }), onSuccess: () => { setEmail(""); setPassword(""); queryClient.invalidateQueries({ queryKey: ["admin", "users"] }); } });
  const del = useMutation({ mutationFn: deleteAdminUser, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "users"] }) });
  const reset = useMutation({ mutationFn: async ({ id, pwd }: { id: number; pwd: string }) => resetAdminUserPassword(id, await hashPassword(pwd)) });
  const changeRole = useMutation({ mutationFn: ({ id, role }: { id: number; role: string }) => updateAdminUserRole(id, role), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "users"] }) });
  const total = Number(users.data?.count || 0);
  return (
    <Card data-settings-dirty={email.trim() || password ? "true" : undefined} className="overflow-hidden rounded-lg shadow-none">
      <AdminPanelHeader
        icon={Users}
        title="用户管理"
        description="查询、创建、删除用户，重置密码和修改角色。"
        count={total}
        countLabel="用户总数"
        actions={
          <form className="flex w-full min-w-0 gap-2 sm:w-auto" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(queryDraft.trim()); }}>
            <Input aria-label="搜索用户邮箱" value={queryDraft} onChange={(event) => setQueryDraft(event.target.value)} placeholder="搜索用户邮箱" className="min-w-0 sm:w-56" />
            <Button type="submit" variant="outline"><Search className="size-4" />查询</Button>
            {(query || queryDraft) && <Button type="button" variant="ghost" onClick={() => { setQueryDraft(""); setQuery(""); setPage(1); }}>清除</Button>}
          </form>
        }
      />
      <CardContent className="p-0">
        <form className="grid gap-3 border-b bg-slate-50/70 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] dark:border-slate-800 dark:bg-slate-900/35" onSubmit={(event) => { event.preventDefault(); if (email.trim() && password) create.mutate(); }}>
          <div className="lg:col-span-3"><div className="text-sm font-semibold">创建用户</div><div className="mt-1 text-xs text-muted-foreground">填写登录邮箱和初始密码，创建后可在列表中分配角色。</div></div>
          <Input aria-label="新用户邮箱" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="新用户邮箱" type="email" />
          <Input aria-label="新用户密码" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="新用户密码" />
          <Button type="submit" disabled={!email.trim() || !password || create.isPending}>{create.isPending ? "创建中..." : "创建用户"}</Button>
        </form>
        {create.isSuccess && <div className="p-4 pb-0"><SuccessText>用户创建成功</SuccessText></div>}
        {create.isError && <div className="p-4 pb-0"><ErrorBox message={create.error.message} /></div>}
        {(del.error || reset.error || changeRole.error) && <div className="p-4 pb-0"><ErrorBox message={(del.error || reset.error || changeRole.error)?.message || "用户操作失败"} /></div>}
        {users.error && <div className="p-4"><ErrorBox message={users.error.message} /></div>}
        <div className="p-3 sm:hidden"><TableScrollHint /></div>
        <div className="overflow-x-auto">
          <Table className="min-w-[900px]"><TableHeader><TableRow><TableHead>ID</TableHead><TableHead>邮箱</TableHead><TableHead>角色</TableHead><TableHead>地址数</TableHead><TableHead>创建时间</TableHead><TableHead>操作</TableHead></TableRow></TableHeader><TableBody>{users.data?.results?.map((u: AdminUser) => <TableRow key={u.id}><TableCell className="font-mono text-xs text-muted-foreground">#{u.id}</TableCell><TableCell className="font-medium">{u.user_email}</TableCell><TableCell><Select disabled={changeRole.isPending} value={u.role_text || "__default"} onValueChange={(value) => changeRole.mutate({ id: u.id, role: value === "__default" ? "" : value })}><SelectTrigger className="h-8 w-[140px]"><SelectValue /></SelectTrigger><SelectContent><SelectGroup><SelectLabel className="normal-case tracking-normal">用户角色</SelectLabel><SelectItem value="__default">默认</SelectItem>{roles.data?.map((role) => <SelectItem key={role.role} value={role.role}>{role.role}</SelectItem>)}</SelectGroup></SelectContent></Select></TableCell><TableCell>{u.address_count || 0}</TableCell><TableCell className="text-muted-foreground">{formatDate(u.created_at)}</TableCell><TableCell><div className="flex gap-2"><PromptButton title="重置密码" description={`为 ${u.user_email} 设置新密码。`} placeholder="输入新密码" onConfirm={(pwd) => reset.mutate({ id: u.id, pwd })}>重置密码</PromptButton><ConfirmButton title="删除用户" description={`确认删除用户 ${u.user_email}？`} onConfirm={() => del.mutate(u.id)}>删除</ConfirmButton></div></TableCell></TableRow>)}</TableBody></Table>
          {users.isLoading && <LoadingText />}
          {!users.isLoading && !users.error && !users.data?.results?.length && <EmptyText text={query ? "没有匹配的用户" : "暂无用户"} />}
        </div>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </CardContent>
    </Card>
  );
}

const settingsCardIcons: Record<string, LucideIcon> = {
  "账号配置": UserCog,
  "Webhook 设置": Webhook,
  "邮件 Webhook": Radio,
  "用户设置": Settings,
  "IP 风控": Ban,
  "AI 提取": Bot,
  "OAuth2 设置": Globe2,
  "维护 / 自动清理": Wrench,
  Telegram: MessageCircle,
  "角色地址配置": ShieldCheck,
};

function SettingsCard({ title, description, children, loading, error, onSave, saving, saved, saveError, actionFeedback, extraActions, dirty }: { title: string; description: string; children: React.ReactNode; loading?: boolean; error?: string; onSave: () => void; saving?: boolean; saved?: boolean; saveError?: string; actionFeedback?: { success?: boolean; successMessage: string; error?: string }; extraActions?: React.ReactNode; dirty?: boolean }) {
  const HeaderIcon = settingsCardIcons[title] || Settings;
  const { toast, showToast, dismissToast } = useActionToast();

  useEffect(() => {
    if (saved) showToast(`${title}已保存`, "success");
  }, [saved, showToast, title]);

  useEffect(() => {
    if (saveError) showToast(`保存失败：${saveError}`, "error", 3200);
  }, [saveError, showToast]);

  useEffect(() => {
    if (actionFeedback?.success) showToast(actionFeedback.successMessage, "success");
  }, [actionFeedback?.success, actionFeedback?.successMessage, showToast]);

  useEffect(() => {
    if (actionFeedback?.error) showToast(actionFeedback.error, "error", 3200);
  }, [actionFeedback?.error, showToast]);

  return (
    <>
    <ActionToast toast={toast} onDismiss={dismissToast} />
    <Card data-settings-dirty={dirty ? "true" : undefined} className="overflow-hidden rounded-lg border-slate-200 bg-white shadow-none dark:border-slate-800 dark:bg-slate-950">
      <CardHeader className="border-b px-5 py-4 dark:border-slate-800 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/35 dark:text-brand-300"><HeaderIcon className="size-[18px]" /></span>
            <div className="min-w-0">
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription className="mt-1 leading-5">{description}</CardDescription>
            </div>
          </div>
          {dirty && <Badge variant="outline" className="w-fit rounded-md border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">有未保存修改</Badge>}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 p-5 sm:p-6">
        {loading && <LoadingText />}
        {error && <ErrorBox message={error} />}
        <div className="flex flex-col gap-5">{children}</div>
      </CardContent>
      <CardFooter className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t bg-white/95 px-5 py-3.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:px-6" aria-live="polite">
        <Button disabled={saving || dirty === false} onClick={onSave}><Save className="h-4 w-4" /> {saving ? "保存中..." : dirty === false ? "已是最新" : dirty ? "保存修改" : "保存设置"}</Button>
        {extraActions}
      </CardFooter>
    </Card>
    </>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div className="flex flex-col gap-2"><div className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</div>{children}</div>; }
function FieldArea({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) { return <Field label={label}><Textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || "每行一个"} className="min-h-28 resize-y" /></Field>; }
function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) { return <Field label={label}><Input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} /></Field>; }
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) { return <div className="flex min-h-14 items-center justify-between gap-4 border-b border-slate-200 px-1 py-3 text-sm last:border-b-0 dark:border-slate-800"><span className={cn("font-semibold", checked ? "text-brand-800 dark:text-brand-200" : "text-slate-700 dark:text-slate-200")}>{label}</span><div className="flex shrink-0 items-center gap-2"><span className={cn("text-xs font-medium", checked ? "text-brand-700 dark:text-brand-300" : "text-slate-500 dark:text-slate-400")}>{checked ? "已开启" : "已关闭"}</span><Switch aria-label={label} checked={checked} onCheckedChange={onChange} /></div></div>; }
function InfoPanel({ title, children }: { title: string; children: React.ReactNode }) { return <div className="rounded-lg border bg-slate-50 p-3 dark:bg-slate-900"><div className="mb-2 font-medium">{title}</div>{children}</div>; }
function JsonPreview({ data }: { data: unknown }) { return <pre className="max-h-[420px] overflow-auto rounded-lg bg-slate-950 p-4 text-xs leading-5 text-slate-100 shadow-inner">{JSON.stringify(data, null, 2)}</pre>; }
function TableScrollHint() { return <div className="mb-2 flex items-center justify-between rounded-lg border border-dashed bg-slate-50/70 px-3 py-2 text-xs text-muted-foreground dark:bg-slate-900/30 sm:hidden"><span>表格可左右滑动查看更多字段</span><span>↔</span></div>; }
function LoadingText({ text = "加载中..." }: { text?: string }) { return <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" /> {text}</div>; }
function EmptyText({ text }: { text: string }) { return <div className="m-3 rounded-lg border border-dashed bg-slate-50/70 p-8 text-center text-sm text-muted-foreground dark:bg-slate-900/30">{text}</div>; }
function SuccessText({ children }: { children: React.ReactNode }) { return <Alert variant="success" className="w-fit px-3 py-2"><AlertDescription>{children}</AlertDescription></Alert>; }
function ErrorBox({ message, title = "操作失败" }: { message: string; title?: string }) { return <Alert variant="destructive"><AlertTitle>{title}</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>; }
function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void; onPageSizeChange: (size: number) => void }) {
  const safeTotal = Math.max(0, total || 0);
  const totalPages = Math.max(1, Math.ceil(safeTotal / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = safeTotal === 0 ? 0 : (current - 1) * pageSize + 1;
  const end = Math.min(current * pageSize, safeTotal);
  const hasPrev = current > 1;
  const hasNext = current < totalPages;
  const pages = Array.from(new Set([1, current - 1, current, current + 1, totalPages].filter((item) => item >= 1 && item <= totalPages)));
  return (
    <div className="flex flex-col gap-3 border-t bg-slate-50/80 px-3 py-3 text-sm dark:bg-slate-900/35 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center justify-between gap-4 text-muted-foreground">
        <span><strong className="font-semibold text-foreground">{start}-{end}</strong> / 共 {safeTotal} 条</span>
        <span className="text-xs sm:hidden">第 {current} / {totalPages} 页</span>
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Select value={String(pageSize)} onValueChange={(value) => { onPageSizeChange(Number(value)); onPageChange(1); }}>
          <SelectTrigger className="h-8 w-[112px]"><SelectValue /></SelectTrigger>
          <SelectContent>{[10, 20, 50, 100].map((size) => <SelectItem key={size} value={String(size)}>{size} 条/页</SelectItem>)}</SelectContent>
        </Select>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" className="size-8" disabled={!hasPrev} onClick={() => onPageChange(1)} aria-label="首页" title="首页"><ChevronsLeft className="size-4" /></Button>
          <Button size="icon" variant="outline" className="size-8" disabled={!hasPrev} onClick={() => onPageChange(current - 1)} aria-label="上一页" title="上一页"><ChevronLeft className="size-4" /></Button>
          <div className="hidden items-center gap-1 lg:flex">
            {pages.map((item, index) => <div key={item} className="flex items-center gap-1">{index > 0 && item - pages[index - 1] > 1 && <span className="px-1 text-muted-foreground">…</span>}<Button size="sm" variant={item === current ? "default" : "outline"} className="h-8 min-w-8 px-2" onClick={() => onPageChange(item)}>{item}</Button></div>)}
          </div>
          <Button size="icon" variant="outline" className="size-8" disabled={!hasNext} onClick={() => onPageChange(current + 1)} aria-label="下一页" title="下一页"><ChevronRight className="size-4" /></Button>
          <Button size="icon" variant="outline" className="size-8" disabled={!hasNext} onClick={() => onPageChange(totalPages)} aria-label="末页" title="末页"><ChevronsRight className="size-4" /></Button>
        </div>
      </div>
    </div>
  );
}
function listFromText(value: string) { return value.split("\n").map((x) => x.trim()).filter(Boolean); }
function textFromList(value: unknown) { return Array.isArray(value) ? value.map(String).join("\n") : typeof value === "string" ? value : ""; }
function ComposeNotice({ draft, onClose }: { draft: ComposeDraft; onClose: () => void }) { return <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><div className="flex items-start justify-between gap-3"><div><div className="font-semibold">已生成写信草稿</div><div className="mt-1">收件人：{draft.to || "未填写"}；主题：{draft.subject}</div></div><Button size="sm" variant="outline" onClick={onClose}>关闭</Button></div></div>; }

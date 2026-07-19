"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { CircleAlert, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { clearStoredHeader, getStoredHeader, setStoredHeader } from "@/lib/auth/token";
import { fetchAdminStatistics } from "@/lib/api/admin";
import { cn } from "@/lib/utils";
import { adminTabMeta, adminTabRouteMap, adminTabs } from "./admin-navigation";
import type { AdminTab, ComposeDraft } from "./admin-types";

type AdminShellProps = {
  activeTab: AdminTab;
  composeDraft: ComposeDraft | null;
  onLogin: (secret: string, customAuth?: string) => Promise<void>;
  onClearSecret: () => Promise<void>;
  renderLogin: (props: { secret: string; onLogin: (secret: string, customAuth?: string) => Promise<void>; clearSecret: () => void }) => React.ReactNode;
  onComposeNoticeClose: () => void;
  renderComposeNotice: (draft: ComposeDraft, onClose: () => void) => React.ReactNode;
  renderError: (message: string) => React.ReactNode;
  children: React.ReactNode;
};

export function AdminShell({ activeTab, composeDraft, onLogin, onClearSecret, renderLogin, onComposeNoticeClose, renderComposeNotice, renderError, children }: AdminShellProps) {
  const queryClient = useQueryClient();
  const [secret, setSecret] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState("");

  useEffect(() => {
    const syncAuth = () => {
      const stored = getStoredHeader("admin");
      setSecret(stored);
      setEnabled(Boolean(stored));
      setAuthReady(true);
    };
    syncAuth();
    window.addEventListener("storage", syncAuth);
    window.addEventListener("admin-auth-changed", syncAuth);
    return () => {
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("admin-auth-changed", syncAuth);
    };
  }, []);

  const verifyQuery = useQuery({ queryKey: ["admin", "verify"], queryFn: fetchAdminStatistics, enabled, retry: false });
  const loginAdmin = async (value: string, customAuth?: string) => {
    await onLogin(value, customAuth);
    setSecret(value.trim());
    setEnabled(Boolean(value.trim()));
  };
  const clearSecret = async () => {
    await onClearSecret();
    setSecret("");
    setEnabled(false);
  };
  const refreshAdmin = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshNote("正在刷新后台数据...");
    const startedAt = Date.now();
    try {
      await queryClient.invalidateQueries({ queryKey: ["admin"], refetchType: "active" });
      setRefreshNote("后台数据已刷新");
    } catch (error) {
      setRefreshNote(error instanceof Error ? `刷新失败：${error.message}` : "刷新失败");
    } finally {
      const remain = Math.max(0, 600 - (Date.now() - startedAt));
      setTimeout(() => setRefreshing(false), remain);
      setTimeout(() => setRefreshNote(""), 2200);
    }
  };

  if (!authReady) return <AdminLoadingState />;
  if (!enabled) return <>{renderLogin({ secret, onLogin: loginAdmin, clearSecret })}</>;

  return (
    <div className="flex w-full max-w-none flex-col gap-4 [&_[data-slot=alert]]:rounded-lg [&_[data-slot=card]]:rounded-lg [&_[data-slot=card]]:shadow-none" data-admin-page={activeTab}>
      <AdminHero
        activeTab={activeTab}
        refreshing={refreshing}
        verifying={verifyQuery.isLoading || verifyQuery.isFetching}
        refreshNote={refreshNote}
        verifyError={verifyQuery.error?.message}
        onRefresh={refreshAdmin}
        onLogout={clearSecret}
      />
      <AdminMobileNav activeTab={activeTab} />
      {verifyQuery.isLoading ? (
        <AdminLoadingState />
      ) : verifyQuery.error ? (
        <AdminVerificationFailure message={verifyQuery.error.message} onLogout={clearSecret} renderError={renderError} />
      ) : (
        <>
          {composeDraft && renderComposeNotice(composeDraft, onComposeNoticeClose)}
          {children}
        </>
      )}
    </div>
  );
}

export function AdminSectionFrame({ tab, children }: { tab: AdminTab; children: React.ReactNode }) {
  return <section aria-label={adminTabs.find((item) => item.key === tab)?.label} className="min-w-0 space-y-4">{children}</section>;
}

function AdminHero({ activeTab, refreshing, verifying, refreshNote, verifyError, onRefresh, onLogout }: { activeTab: AdminTab; refreshing: boolean; verifying: boolean; refreshNote: string; verifyError?: string; onRefresh: () => void; onLogout: () => void }) {
  const current = adminTabs.find((item) => item.key === activeTab) || adminTabs[0];
  const meta = adminTabMeta[activeTab];
  const Icon = current.icon;
  const statusError = Boolean(verifyError) || refreshNote.includes("失败");
  const statusBusy = !statusError && (verifying || refreshing);
  const statusLabel = statusError ? "权限验证失败" : refreshNote || (statusBusy ? "正在同步后台数据" : "管理员权限已启用");
  return (
    <header className="border-b border-slate-200 pb-4 dark:border-slate-800">
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-900 dark:bg-brand-950/40 dark:text-brand-300">
            <Icon className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <ShieldCheck className="size-3 text-brand-600" />
              <span>管理后台</span><span className="text-slate-300 dark:text-slate-700">/</span><span>{meta.group}</span>
            </div>
            <h1 className="mt-1 text-xl font-semibold text-slate-950 dark:text-slate-50">{current.label}</h1>
            <p className="mt-0.5 max-w-3xl text-sm leading-5 text-muted-foreground">{meta.description}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
          <span role="status" aria-live="polite" className={cn("inline-flex min-h-8 flex-1 items-center gap-2 rounded-md border px-3 text-xs font-medium sm:flex-none", statusError ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/25 dark:text-red-300" : "border-slate-200 bg-white text-muted-foreground dark:border-slate-800 dark:bg-slate-900")}>
            <span className={cn("size-2 rounded-full", statusError ? "bg-red-500" : statusBusy ? "animate-pulse bg-amber-500" : "bg-emerald-500")} />
            {statusLabel}
          </span>
          <Button variant="outline" size="sm" disabled={refreshing} onClick={onRefresh}><RefreshCw className={cn("size-4", refreshing && "animate-spin")} />{refreshing ? "刷新中" : "刷新数据"}</Button>
          <Button variant="ghost" size="sm" onClick={onLogout} className="text-slate-600 hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-950/30 dark:hover:text-red-300"><LogOut className="size-4" />退出</Button>
        </div>
      </div>
    </header>
  );
}

function AdminMobileNav({ activeTab }: { activeTab: AdminTab }) {
  const router = useRouter();
  const current = adminTabs.find((item) => item.key === activeTab) || adminTabs[0];
  const CurrentIcon = current.icon;
  const groups = Array.from(new Set(adminTabs.map((item) => adminTabMeta[item.key].group)));
  return (
    <nav aria-label="管理后台页面" className="xl:hidden">
      <Select value={activeTab} onValueChange={(value) => router.push(adminTabRouteMap[value as AdminTab])}>
        <SelectTrigger aria-label="切换管理页面" className="h-14 rounded-lg border-slate-200 bg-white px-3 shadow-none dark:border-slate-800 dark:bg-slate-950 [&>span]:line-clamp-none">
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"><CurrentIcon className="size-4" /></span>
            <span className="min-w-0 text-left">
              <span className="block text-[11px] font-medium leading-4 text-muted-foreground">管理页面 · {adminTabMeta[activeTab].group}</span>
              <span className="block truncate text-sm font-semibold leading-5 text-slate-950 dark:text-slate-50"><SelectValue /></span>
            </span>
          </span>
        </SelectTrigger>
        <SelectContent>
          {groups.map((group) => (
            <SelectGroup key={group}>
              <SelectLabel className="normal-case tracking-normal">{group}</SelectLabel>
              {adminTabs.filter((item) => adminTabMeta[item.key].group === group).map((item) => (
                <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </nav>
  );
}

function AdminLoadingState() {
  return (
    <Card className="mx-auto max-w-xl border-dashed bg-white/80 dark:bg-slate-950/80">
      <CardContent className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin text-brand-600" /> 正在验证管理员状态...
      </CardContent>
    </Card>
  );
}

function AdminVerificationFailure({ message, onLogout, renderError }: { message: string; onLogout: () => void; renderError: (message: string) => React.ReactNode }) {
  return (
    <Card className="border-red-200 bg-white dark:border-red-900/70 dark:bg-slate-950">
      <CardContent className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600 dark:bg-red-950/35 dark:text-red-300"><CircleAlert className="size-5" /></span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">无法加载管理数据</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">当前凭据未通过 Worker 验证。请重新登录后继续，避免在未验证状态下展示无效配置。</p>
          </div>
        </div>
        {renderError(`管理员验证失败：${message}`)}
        <div>
          <Button type="button" onClick={onLogout}><LogOut className="size-4" />重新登录</Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function useAdminAuthActions() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const loginAdmin = async (value: string, customAuth?: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setStoredHeader("admin", trimmed);
    setStoredHeader("custom", customAuth?.trim() || getStoredHeader("custom") || trimmed);
    window.dispatchEvent(new Event("admin-auth-changed"));
    await queryClient.removeQueries({ queryKey: ["admin"] });
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    window.dispatchEvent(new Event("admin-auth-changed"));
    router.replace("/admin");
  };
  const clearSecret = async () => {
    clearStoredHeader("admin");
    window.dispatchEvent(new Event("admin-auth-changed"));
    await queryClient.removeQueries({ queryKey: ["admin"] });
  };
  return { loginAdmin, clearSecret };
}

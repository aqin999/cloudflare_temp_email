"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { clearStoredHeader, getStoredHeader, setStoredHeader } from "@/lib/auth/token";
import { fetchAdminStatistics } from "@/lib/api/admin";
import { cn } from "@/lib/utils";
import { adminTabMeta, adminTabs } from "./admin-navigation";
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
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.refetchQueries({ queryKey: ["admin"], type: "active" });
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
    <div className="flex w-full max-w-none flex-col gap-5">
      <AdminHero
        activeTab={activeTab}
        refreshing={refreshing}
        refreshNote={refreshNote}
        verifyError={verifyQuery.error?.message}
        onRefresh={refreshAdmin}
        onLogout={clearSecret}
        renderError={renderError}
      />
      {composeDraft && renderComposeNotice(composeDraft, onComposeNoticeClose)}
      {children}
      {refreshing && <AdminRefreshOverlay note={refreshNote} />}
    </div>
  );
}

export function AdminSectionFrame({ tab, children }: { tab: AdminTab; children: React.ReactNode }) {
  const meta = adminTabMeta[tab];
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">{meta.group}</div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50">{adminTabs.find((item) => item.key === tab)?.label}</h2>
        </div>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground">{meta.description}</p>
      </div>
      {children}
    </section>
  );
}

function AdminHero({ activeTab, refreshing, refreshNote, verifyError, onRefresh, onLogout, renderError }: { activeTab: AdminTab; refreshing: boolean; refreshNote: string; verifyError?: string; onRefresh: () => void; onLogout: () => void; renderError: (message: string) => React.ReactNode }) {
  return (
    <Card className="overflow-hidden border-slate-200/70 bg-white/95 shadow-sm dark:bg-slate-950/95">
      <CardHeader className="space-y-4 pb-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <Badge variant="secondary" className="w-fit rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">Admin Console</Badge>
            <CardTitle className="flex items-center gap-2 text-2xl tracking-tight"><ShieldCheck className="h-5 w-5 text-emerald-600" /> 管理后台</CardTitle>
            <CardDescription className="max-w-2xl leading-6">集中管理邮箱、邮件、Worker 配置和高级功能。常用操作保持在当前页，危险操作统一二次确认。</CardDescription>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={refreshing} onClick={onRefresh}><RefreshCw className="h-4 w-4" /> {refreshing ? "刷新中" : "刷新后台"}</Button>
              <Button variant="outline" size="sm" onClick={onLogout}>退出管理员</Button>
            </div>
            {refreshNote && <div className={cn("rounded-full px-2 py-1 text-xs", refreshNote.includes("失败") ? "bg-red-50 text-red-600 dark:bg-red-950/30" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300")}>{refreshNote}</div>}
          </div>
        </div>
        {verifyError && renderError(`管理员验证失败：${verifyError}`)}
        <AdminBreadcrumb tab={activeTab} />
      </CardHeader>
    </Card>
  );
}

function AdminRefreshOverlay({ note }: { note: string }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/10 px-4 backdrop-blur-[1px] dark:bg-slate-950/35">
      <div className="w-full max-w-xl rounded-3xl border bg-white/95 p-8 text-center shadow-2xl shadow-slate-300/50 dark:border-slate-800 dark:bg-slate-950/95 dark:shadow-black/30">
        <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          <RefreshCw className="h-5 w-5 animate-spin" />
        </div>
        <h2 className="text-xl font-bold tracking-tight">正在刷新后台数据</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{note || "正在同步管理员状态、后台统计和当前页面查询..."}</p>
      </div>
    </div>
  );
}

function AdminBreadcrumb({ tab }: { tab: AdminTab }) {
  const current = adminTabs.find((item) => item.key === tab) || adminTabs[0];
  const meta = adminTabMeta[tab];
  const Icon = current.icon;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-slate-50/80 px-4 py-3 dark:bg-slate-900/30 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">管理后台</span>
          <span className="text-muted-foreground">/</span>
          <Badge variant="secondary">{meta.group}</Badge>
          <span className="text-muted-foreground">/</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300"><Icon className="h-4 w-4" />{current.label}</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{meta.description}</p>
      </div>
      <Badge variant="outline" className="w-fit">左侧菜单可折叠</Badge>
    </div>
  );
}

function AdminLoadingState() {
  return (
    <Card className="mx-auto max-w-xl border-dashed bg-white/80 dark:bg-slate-950/80">
      <CardContent className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin text-emerald-600" /> 正在验证管理员状态...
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

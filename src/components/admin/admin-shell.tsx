"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { RefreshCw, ShieldCheck } from "lucide-react";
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
    </div>
  );
}

export function AdminSectionFrame({ tab, children }: { tab: AdminTab; children: React.ReactNode }) {
  const meta = adminTabMeta[tab];
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{meta.group}</div>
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
    <Card className="overflow-hidden border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <CardHeader className="space-y-0 p-0">
        <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-emerald-600" /> 管理后台</CardTitle>
            <CardDescription className="mt-1">邮箱、邮件与 Worker 配置</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span role="status" aria-live="polite" className={cn("mr-1 text-xs", refreshNote.includes("失败") ? "text-red-600 dark:text-red-300" : "text-muted-foreground")}>{refreshNote || "管理员权限已启用"}</span>
            <Button variant="outline" size="sm" disabled={refreshing} onClick={onRefresh}><RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /> {refreshing ? "刷新中" : "刷新后台"}</Button>
            <Button variant="outline" size="sm" onClick={onLogout}>退出管理员</Button>
          </div>
        </div>
        {verifyError && <div className="border-t p-4">{renderError(`管理员验证失败：${verifyError}`)}</div>}
        <AdminBreadcrumb tab={activeTab} />
      </CardHeader>
    </Card>
  );
}

function AdminBreadcrumb({ tab }: { tab: AdminTab }) {
  const current = adminTabs.find((item) => item.key === tab) || adminTabs[0];
  const meta = adminTabMeta[tab];
  const Icon = current.icon;
  return (
    <div className="flex items-center gap-2 border-t bg-slate-50 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900/35">
      <span className="text-muted-foreground">管理后台</span>
      <span className="text-muted-foreground">/</span>
      <span className="text-xs font-medium text-muted-foreground">{meta.group}</span>
      <span className="text-muted-foreground">/</span>
      <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300"><Icon className="h-4 w-4 shrink-0" /><span className="truncate">{current.label}</span></span>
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

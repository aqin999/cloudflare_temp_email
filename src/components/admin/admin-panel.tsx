"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { KeyRound, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { AdminSectionFrame, AdminShell, useAdminAuthActions } from "@/components/admin/admin-shell";
import { adminTabRouteMap, getAdminTabFromPath } from "@/components/admin/admin-navigation";
import type { AdminTab, ComposeDraft } from "@/components/admin/admin-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { clearStoredHeader, getStoredHeader } from "@/lib/auth/token";

const Dashboard = dynamic(() => import("./dashboard-panel").then((mod) => mod.Dashboard), { ssr: false, loading: () => <AdminTabLoading /> });
const AddressManager = dynamic(() => import("./address-manager-panel").then((mod) => mod.AddressManager), { ssr: false, loading: () => <AdminTabLoading /> });
const CreateAddressPanel = dynamic(() => import("./create-address-panel").then((mod) => mod.CreateAddressPanel), { ssr: false, loading: () => <AdminTabLoading /> });
const AdminMailsPanel = dynamic(() => import("./mail-manager-panel").then((mod) => mod.AdminMailsPanel), { ssr: false, loading: () => <AdminTabLoading /> });
const UnknownMailsPanel = dynamic(() => import("./mail-manager-panel").then((mod) => mod.UnknownMailsPanel), { ssr: false, loading: () => <AdminTabLoading /> });
const AdminSendboxPanel = dynamic(() => import("./sendbox-panel").then((mod) => mod.AdminSendboxPanel), { ssr: false, loading: () => <AdminTabLoading /> });
const WorkerConfigPanel = dynamic(() => import("./worker-config-panel").then((mod) => mod.WorkerConfigPanel), { ssr: false, loading: () => <AdminTabLoading /> });
const AdvancedPanel = dynamic(() => import("./advanced-panel").then((mod) => mod.AdvancedPanel), { ssr: false, loading: () => <AdminTabLoading /> });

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
  const [draft, setDraft] = useState(secret);
  const [customAuth, setCustomAuth] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setDraft(secret);
    setCustomAuth(secret ? getStoredHeader("custom") : "");
  }, [secret]);

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!draft.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await onLogin(draft, customAuth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "管理员登录失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <Card className="rounded-xl shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand-600" /> 管理员登录</CardTitle>
          <CardDescription>请输入 Worker 中 ADMIN_PASSWORDS 配置的管理员密码。若 Worker 同时配置了站点访问密码，请填写下方可选项。</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            <div className="block space-y-2"><div className="text-sm font-medium">管理员密码</div><Input type="password" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="ADMIN_PASSWORDS / x-admin-auth" autoComplete="current-password" /></div>
            <div className="block space-y-2"><div className="text-sm font-medium">站点访问密码（可选）</div><Input type="password" value={customAuth} onChange={(e) => setCustomAuth(e.target.value)} placeholder="PASSWORDS / x-custom-auth，留空时复用管理员密码" autoComplete="current-password" /></div>
            {error && <ErrorBox message={error} />}
            <div className="flex gap-2">
              <Button type="submit" className="flex-1" disabled={!draft.trim() || submitting}><KeyRound className="h-4 w-4" /> {submitting ? "正在进入..." : "进入管理后台"}</Button>
              <Button type="button" variant="outline" onClick={() => { setDraft(""); setCustomAuth(""); setError(""); clearStoredHeader("custom"); clearSecret(); }}><Trash2 className="h-4 w-4" /> 清除</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminTabLoading() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950" role="status" aria-label="正在加载当前后台模块">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-lg" />
        <div className="flex-1 space-y-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-64 max-w-full" /></div>
        <RefreshCw className="size-4 animate-spin text-brand-600" />
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
    </div>
  );
}

function ComposeNotice({ draft, onClose }: { draft: ComposeDraft; onClose: () => void }) {
  return <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><div className="flex items-start justify-between gap-3"><div><div className="font-semibold">已生成写信草稿</div><div className="mt-1">收件人：{draft.to || "未填写"}；主题：{draft.subject}</div></div><Button size="sm" variant="outline" onClick={onClose}>关闭</Button></div></div>;
}

function ErrorBox({ message }: { message: string }) {
  return <Alert variant="destructive"><AlertTitle>操作失败</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>;
}

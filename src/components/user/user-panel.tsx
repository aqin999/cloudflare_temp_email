"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AtSign, CheckCircle2, Link2, LogOut, RefreshCw, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActionToast, useActionToast } from "@/components/common/feedback";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { bindCurrentAddressToUser, fetchBoundAddressJwt, loginUser, registerUser, sendUserVerifyCode, transferUserAddress, unbindUserAddress } from "@/lib/api/user";
import { clearStoredHeader, getStoredHeader, getStoredToken, setStoredHeader, setStoredToken } from "@/lib/auth/token";
import { hashPassword } from "@/utils/password";
import { useBoundAddresses, useUserOpenSettings, useUserSettings } from "@/hooks/use-user";
import { useUserStore } from "@/stores/user-store";
import { cn } from "@/lib/utils";

function roleText(role: unknown) {
  if (!role) return "普通用户";
  if (typeof role === "string") return role || "普通用户";
  if (typeof role === "object" && role && "role" in role) return String((role as { role?: string }).role || "普通用户");
  return "普通用户";
}

function errText(error: unknown) {
  return error instanceof Error ? error.message : String(error || "操作失败");
}

export function UserPanel({ compact = false }: { compact?: boolean } = {}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [verifyTimeout, setVerifyTimeout] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [transferId, setTransferId] = useState<number | null>(null);
  const [transferTarget, setTransferTarget] = useState("");
  const [pendingUnbind, setPendingUnbind] = useState<{ id: number; name: string } | null>(null);
  const [hasUserToken, setHasUserToken] = useState(false);
  const { toast, showToast, dismissToast } = useActionToast();

  const setAccountSession = useUserStore((state) => state.setAccountSession);
  const clearAccountSession = useUserStore((state) => state.clearAccountSession);
  const currentAddress = useUserStore((state) => state.address);

  useEffect(() => {
    setMounted(true);
    setHasUserToken(Boolean(getStoredHeader("user")));
  }, []);

  const openSettings = useUserOpenSettings();
  const settings = useUserSettings(hasUserToken);
  const addresses = useBoundAddresses(hasUserToken);
  const loggedIn = mounted && hasUserToken;
  const userInfo = settings.data;
  const userRole = useMemo(() => roleText(userInfo?.user_role), [userInfo?.user_role]);

  useEffect(() => {
    if (!userInfo) return;
    if (userInfo.new_user_token) setStoredHeader("user", userInfo.new_user_token);
    if (userInfo.access_token) setStoredHeader("userAccess", userInfo.access_token);
    setAccountSession({
      userEmail: userInfo.user_email,
      userId: userInfo.user_id,
      isAdmin: Boolean(userInfo.is_admin),
      accessToken: userInfo.access_token || "",
      userRole,
    });
  }, [setAccountSession, userInfo, userRole]);

  useEffect(() => {
    if (verifyTimeout <= 0) return;
    const timer = window.setInterval(() => setVerifyTimeout((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [verifyTimeout]);

  const login = useMutation({
    mutationFn: async () => {
      if (!email.trim() || !password) throw new Error("请输入邮箱和密码");
      return loginUser(email.trim(), await hashPassword(password));
    },
    onSuccess: async (data) => {
      setStoredHeader("user", data.jwt);
      setHasUserToken(true);
      window.dispatchEvent(new Event("mailbox-token-changed"));
      showToast("登录成功，正在同步用户资料", "success");
      await queryClient.invalidateQueries({ queryKey: ["user-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
      await settings.refetch();
      await addresses.refetch();
    },
    onError: (error) => showToast(`登录失败：${errText(error)}`, "error", 3200),
  });

  const register = useMutation({
    mutationFn: async () => {
      if (!email.trim() || !password) throw new Error("请输入邮箱和密码");
      if (openSettings.data?.enableMailVerify && !code.trim()) throw new Error("请输入验证码");
      return registerUser(email.trim(), await hashPassword(password), code.trim());
    },
    onSuccess: () => {
      setTab("login");
      showToast("注册成功，请使用刚才的账号登录", "success", 3200);
    },
    onError: (error) => showToast(`注册失败：${errText(error)}`, "error", 3200),
  });

  const sendCode = useMutation({
    mutationFn: async () => {
      if (!email.trim()) throw new Error("请先输入邮箱");
      return sendUserVerifyCode(email.trim());
    },
    onSuccess: (data) => {
      const ttl = data.expirationTtl || 300;
      setVerifyTimeout(ttl);
      showToast(`验证码已发送，${ttl} 秒内有效`, "success");
    },
    onError: (error) => showToast(`验证码发送失败：${errText(error)}`, "error", 3200),
  });

  const bindAddress = useMutation({
    mutationFn: bindCurrentAddressToUser,
    onSuccess: async () => {
      showToast("当前邮箱已绑定到普通用户账号", "success");
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
    },
    onError: (error) => showToast(`绑定失败：${errText(error)}`, "error", 3200),
  });

  const switchAddress = useMutation({
    mutationFn: fetchBoundAddressJwt,
    onSuccess: async (data) => {
      if (!data.jwt) throw new Error("后端没有返回邮箱 JWT");
      setStoredToken(data.jwt);
      showToast("已切换邮箱，收件箱将在刷新后更新", "success", 3200);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("mailbox-token-changed"));
      await queryClient.invalidateQueries({ queryKey: ["address-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["mails"] });
      await queryClient.invalidateQueries({ queryKey: ["sendbox"] });
    },
    onError: (error) => showToast(`切换失败：${errText(error)}`, "error", 3200),
  });

  const unbind = useMutation({
    mutationFn: unbindUserAddress,
    onSuccess: async () => {
      setPendingUnbind(null);
      showToast("邮箱地址已解绑", "success");
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
    },
    onError: (error) => showToast(`解绑失败：${errText(error)}`, "error", 3200),
  });

  const transfer = useMutation({
    mutationFn: async () => {
      if (!transferId) throw new Error("请选择要转移的邮箱");
      if (!transferTarget.trim()) throw new Error("请输入目标用户邮箱");
      return transferUserAddress(transferId, transferTarget.trim());
    },
    onSuccess: async () => {
      showToast("邮箱地址已转移", "success");
      setTransferId(null);
      setTransferTarget("");
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
    },
    onError: (error) => showToast(`转移失败：${errText(error)}`, "error", 3200),
  });

  const logout = async () => {
    clearStoredHeader("user");
    clearStoredHeader("userAccess");
    clearAccountSession();
    setHasUserToken(false);
    window.dispatchEvent(new Event("mailbox-token-changed"));
    await queryClient.removeQueries({ queryKey: ["user-settings"] });
    await queryClient.removeQueries({ queryKey: ["user", "bound-addresses"] });
    showToast("已退出普通用户账号", "info");
  };

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const results = await Promise.all([settings.refetch(), addresses.refetch(), openSettings.refetch()]);
      const failed = results.find((result) => result.error);
      if (failed?.error) throw failed.error;
      showToast("用户数据已刷新", "success");
    } catch (error) {
      showToast(`刷新失败：${errText(error)}`, "error", 3200);
    } finally {
      setRefreshing(false);
    }
  };

  if (!mounted) return null;

  if (!loggedIn) {
    const registrationEnabled = openSettings.data?.enable !== false;
    const needVerify = Boolean(openSettings.data?.enableMailVerify);
    const oauthProviders = openSettings.data?.oauth2ClientIDs || [];
    return (
      <>
        <div className={cn("mx-auto overflow-hidden border bg-white shadow-lg shadow-slate-200/60 dark:bg-slate-950 dark:shadow-none", compact ? "max-w-xl rounded-xl" : "grid max-w-5xl rounded-xl lg:grid-cols-[minmax(0,0.9fr)_minmax(420px,1.1fr)]")}>
        {!compact && <section className="hidden border-r bg-slate-50 p-8 text-slate-950 dark:bg-slate-900/35 dark:text-white lg:block">
          <div className="flex h-full flex-col justify-between gap-10">
            <div>
              <div className="grid h-11 w-11 place-items-center rounded-lg bg-brand-600 text-white"><ShieldCheck className="h-5 w-5" /></div>
              <h1 className="mt-6 text-3xl font-bold leading-tight">统一管理多个临时邮箱</h1>
              <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-300">登录后可绑定、切换和转移邮箱地址，并在不同设备上恢复自己的收件工作区。</p>
            </div>
            <div className="divide-y border-y text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-3 py-4"><CheckCircle2 className="mt-0.5 h-4 w-4 text-brand-600" />登录成功后自动保存用户凭据。</div>
              <div className="flex items-start gap-3 py-4"><CheckCircle2 className="mt-0.5 h-4 w-4 text-brand-600" />支持绑定、切换、解绑和转移邮箱。</div>
              <div className="flex items-start gap-3 py-4"><CheckCircle2 className="mt-0.5 h-4 w-4 text-brand-600" />角色权限和邮箱状态保持同步。</div>
            </div>
          </div>
        </section>}

        <section className={cn("p-5 sm:p-8", compact ? "lg:p-8" : "lg:p-10")}>
          <div className={cn("mb-8", compact && "mb-6")}>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-lg bg-brand-600 text-white"><UserRound className="h-5 w-5" /></span>
              <div><h2 className="text-2xl font-black tracking-tight">{tab === "login" ? "用户登录" : "创建用户账号"}</h2><p className="mt-1 text-sm text-muted-foreground">登录后统一管理邮箱地址。</p></div>
            </div>
          </div>

          <div className="space-y-5 rounded-xl border border-slate-200 p-5 dark:border-slate-800 sm:p-6">
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-900">
                <button className={cn("rounded-md px-3 py-2.5 font-semibold transition", tab === "login" && "bg-white text-brand-700 shadow-sm dark:bg-slate-800")} onClick={() => setTab("login")}>登录</button>
                <button className={cn("rounded-md px-3 py-2.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", tab === "register" && "bg-white text-brand-700 shadow-sm dark:bg-slate-800")} onClick={() => setTab("register")} disabled={!registrationEnabled}>注册</button>
              </div>

              <div className="space-y-3">
                <label className="block space-y-2"><span className="text-sm font-medium">用户邮箱</span><Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" type="email" autoComplete="email" /></label>
                <label className="block space-y-2"><span className="text-sm font-medium">密码</span><Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="请输入密码" type="password" autoComplete={tab === "login" ? "current-password" : "new-password"} /></label>
                {tab === "register" && needVerify && <label className="block space-y-2"><span className="text-sm font-medium">邮箱验证码</span><div className="flex gap-2"><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" /><Button variant="outline" disabled={sendCode.isPending || verifyTimeout > 0} onClick={() => sendCode.mutate()}>{verifyTimeout > 0 ? `${verifyTimeout}s` : "发送验证码"}</Button></div></label>}
              </div>

              {tab === "login" ? <Button size="lg" className="w-full" disabled={login.isPending} onClick={() => login.mutate()}>{login.isPending ? "登录中..." : "登录用户中心"}</Button> : <Button size="lg" className="w-full" disabled={!registrationEnabled || register.isPending} onClick={() => register.mutate()}>{register.isPending ? "注册中..." : "注册账号"}</Button>}
              {!!oauthProviders.length && <div className="space-y-2"><div className="text-center text-xs text-muted-foreground">或使用第三方登录</div><div className="grid gap-2">{oauthProviders.map((item) => <Button key={item.clientID} variant="outline" disabled>{item.name || "OAuth2"}</Button>)}</div></div>}
              {!registrationEnabled && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">后端当前关闭了普通用户注册。</p>}
          </div>
        </section>
        </div>
        <ActionToast toast={toast} onDismiss={dismissToast} />
      </>
    );
  }

  const rows = addresses.data?.results || [];
  const hasAddressToken = Boolean(getStoredToken());

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">普通用户中心</h1>
          <p className="mt-1 text-sm text-muted-foreground">账号资料、邮箱绑定和角色权限状态。</p>
        </div>
        <div className="flex gap-2"><Button variant="outline" disabled={refreshing} onClick={() => void refresh()}><RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /> {refreshing ? "刷新中..." : "刷新"}</Button><Button variant="outline" onClick={() => void logout()}><LogOut className="h-4 w-4" /> 退出</Button></div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader className="pb-3"><CardTitle className="text-sm text-muted-foreground">用户邮箱</CardTitle></CardHeader><CardContent><div className="break-all text-lg font-semibold">{userInfo?.user_email || "加载中..."}</div></CardContent></Card>
        <Card><CardHeader className="pb-3"><CardTitle className="text-sm text-muted-foreground">角色权限</CardTitle></CardHeader><CardContent><div className="flex flex-wrap gap-2"><Badge variant={userInfo?.is_admin ? "default" : "secondary"}>{userRole}</Badge>{userInfo?.is_admin && <Badge><ShieldCheck className="mr-1 h-3 w-3" />管理员</Badge>}</div></CardContent></Card>
        <Card><CardHeader className="pb-3"><CardTitle className="text-sm text-muted-foreground">当前邮箱</CardTitle></CardHeader><CardContent><div className="break-all text-sm font-medium">{currentAddress || (hasAddressToken ? "已保存邮箱凭据，刷新后同步地址" : "未选择邮箱")}</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><CardTitle>绑定邮箱地址</CardTitle><CardDescription>当前账号已绑定的邮箱。切换邮箱会把该邮箱 JWT 保存为当前邮箱凭据。</CardDescription></div>
            <Button disabled={!hasAddressToken || bindAddress.isPending} onClick={() => bindAddress.mutate()}><Link2 className="h-4 w-4" /> 绑定当前邮箱</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {addresses.isLoading && <div className="text-sm text-muted-foreground">加载绑定邮箱中...</div>}
          {addresses.error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{addresses.error.message}</div>}
          {!rows.length && !addresses.isLoading && <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground"><AtSign className="mx-auto mb-2 h-8 w-8" />还没有绑定邮箱。请先在“邮箱地址”创建/恢复邮箱，再回到这里绑定。</div>}
          <div className="grid gap-3">
            {rows.map((item) => (
              <div key={item.id} className="rounded-xl border bg-white p-4 shadow-sm dark:bg-slate-950">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0"><div className="break-all font-semibold">{item.name}</div><div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground"><Badge variant="secondary">收件 {item.mail_count ?? 0}</Badge><Badge variant="secondary">发件 {item.send_count ?? 0}</Badge><span>ID #{item.id}</span></div></div>
                  <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => switchAddress.mutate(item.id)}>切换到此邮箱</Button><Button size="sm" variant="outline" onClick={() => setTransferId(item.id)}>转移</Button><Button size="sm" variant="destructive" disabled={unbind.isPending} onClick={() => { unbind.reset(); setPendingUnbind({ id: item.id, name: item.name }); }}><Trash2 className="h-4 w-4" />解绑</Button></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={pendingUnbind !== null} onOpenChange={(open) => { if (!open && !unbind.isPending) setPendingUnbind(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>解绑邮箱地址</DialogTitle>
            <DialogDescription>解绑后，该邮箱将不再显示在当前用户账号中。邮箱凭据本身不会被删除。</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-slate-50 px-3 py-2 font-mono text-sm dark:bg-slate-900">{pendingUnbind?.name}</div>
          {unbind.isError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">{errText(unbind.error)}</div>}
          <DialogFooter>
            <Button variant="outline" disabled={unbind.isPending} onClick={() => setPendingUnbind(null)}>取消</Button>
            <Button variant="destructive" disabled={!pendingUnbind || unbind.isPending} onClick={() => pendingUnbind && unbind.mutate(pendingUnbind.id)}><Trash2 className="h-4 w-4" />{unbind.isPending ? "解绑中..." : "确认解绑"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {transferId && <Card className="border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20"><CardHeader><CardTitle>转移邮箱地址</CardTitle><CardDescription>转移后该邮箱会从当前账号移到目标用户账号。</CardDescription></CardHeader><CardContent className="space-y-3"><Input value={transferTarget} onChange={(e) => setTransferTarget(e.target.value)} placeholder="目标用户邮箱" /><div className="flex gap-2"><Button variant="destructive" disabled={transfer.isPending} onClick={() => transfer.mutate()}>{transfer.isPending ? "转移中..." : "确认转移"}</Button><Button variant="outline" onClick={() => setTransferId(null)}>取消</Button></div></CardContent></Card>}

      <details className="overflow-hidden rounded-xl border bg-white shadow-sm dark:bg-slate-950"><summary className="cursor-pointer px-5 py-4 text-sm font-semibold">用户接口诊断信息</summary><div className="border-t p-4"><Textarea readOnly className="min-h-[140px] font-mono text-xs" value={JSON.stringify({ user: userInfo || null, boundAddressCount: rows.length }, null, 2)} /></div></details>
      </div>
      <ActionToast toast={toast} onDismiss={dismissToast} />
    </>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AtSign, CheckCircle2, Link2, LogOut, Mail, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  const [message, setMessage] = useState("");
  const [verifyTimeout, setVerifyTimeout] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [transferId, setTransferId] = useState<number | null>(null);
  const [transferTarget, setTransferTarget] = useState("");
  const [hasUserToken, setHasUserToken] = useState(false);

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
      setMessage("登录成功，正在同步用户资料...");
      await queryClient.invalidateQueries({ queryKey: ["user-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
      await settings.refetch();
      await addresses.refetch();
    },
    onError: (error) => setMessage(`登录失败：${errText(error)}`),
  });

  const register = useMutation({
    mutationFn: async () => {
      if (!email.trim() || !password) throw new Error("请输入邮箱和密码");
      if (openSettings.data?.enableMailVerify && !code.trim()) throw new Error("请输入验证码");
      return registerUser(email.trim(), await hashPassword(password), code.trim());
    },
    onSuccess: () => {
      setTab("login");
      setMessage("注册成功，请使用刚才的账号登录。");
    },
    onError: (error) => setMessage(`注册失败：${errText(error)}`),
  });

  const sendCode = useMutation({
    mutationFn: async () => {
      if (!email.trim()) throw new Error("请先输入邮箱");
      return sendUserVerifyCode(email.trim());
    },
    onSuccess: (data) => {
      const ttl = data.expirationTtl || 300;
      setVerifyTimeout(ttl);
      setMessage(`验证码已发送，${ttl} 秒内有效。`);
    },
    onError: (error) => setMessage(`验证码发送失败：${errText(error)}`),
  });

  const bindAddress = useMutation({
    mutationFn: bindCurrentAddressToUser,
    onSuccess: async () => {
      setMessage("当前邮箱已绑定到普通用户账号。");
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
    },
    onError: (error) => setMessage(`绑定失败：${errText(error)}`),
  });

  const switchAddress = useMutation({
    mutationFn: fetchBoundAddressJwt,
    onSuccess: async (data) => {
      if (!data.jwt) throw new Error("后端没有返回邮箱 JWT");
      setStoredToken(data.jwt);
      setMessage("已切换到所选邮箱。收件箱刷新后会显示该邮箱邮件。");
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("mailbox-token-changed"));
      await queryClient.invalidateQueries({ queryKey: ["address-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["mails"] });
      await queryClient.invalidateQueries({ queryKey: ["sendbox"] });
    },
    onError: (error) => setMessage(`切换失败：${errText(error)}`),
  });

  const unbind = useMutation({
    mutationFn: unbindUserAddress,
    onSuccess: async () => {
      setMessage("已解绑邮箱地址。");
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
    },
    onError: (error) => setMessage(`解绑失败：${errText(error)}`),
  });

  const transfer = useMutation({
    mutationFn: async () => {
      if (!transferId) throw new Error("请选择要转移的邮箱");
      if (!transferTarget.trim()) throw new Error("请输入目标用户邮箱");
      return transferUserAddress(transferId, transferTarget.trim());
    },
    onSuccess: async () => {
      setMessage("邮箱地址已转移。");
      setTransferId(null);
      setTransferTarget("");
      await queryClient.invalidateQueries({ queryKey: ["user", "bound-addresses"] });
    },
    onError: (error) => setMessage(`转移失败：${errText(error)}`),
  });

  const logout = async () => {
    clearStoredHeader("user");
    clearStoredHeader("userAccess");
    clearAccountSession();
    setHasUserToken(false);
    window.dispatchEvent(new Event("mailbox-token-changed"));
    setMessage("已退出普通用户账号。");
    await queryClient.removeQueries({ queryKey: ["user-settings"] });
    await queryClient.removeQueries({ queryKey: ["user", "bound-addresses"] });
  };

  const refresh = async () => {
    setMessage("正在刷新用户数据...");
    await Promise.all([settings.refetch(), addresses.refetch(), openSettings.refetch()]);
    setMessage("用户数据已刷新。");
  };

  if (!mounted) return null;

  if (!loggedIn) {
    const registrationEnabled = openSettings.data?.enable !== false;
    const needVerify = Boolean(openSettings.data?.enableMailVerify);
    const oauthProviders = openSettings.data?.oauth2ClientIDs || [];
    return (
      <div className={cn("mx-auto overflow-hidden border bg-white shadow-2xl shadow-slate-200/70 dark:bg-slate-950", compact ? "max-w-xl rounded-[1.75rem]" : "grid max-w-6xl rounded-[2rem] lg:grid-cols-[minmax(0,0.95fr)_minmax(420px,1.05fr)]")}>
        {!compact && <section className="relative hidden overflow-hidden bg-slate-950 p-8 text-white lg:block">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />
          <div className="absolute -bottom-20 left-10 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="relative flex h-full flex-col justify-between gap-10">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-sm text-emerald-200"><ShieldCheck className="h-4 w-4" /> 普通用户系统</div>
              <h1 className="mt-8 text-4xl font-black leading-tight tracking-tight">登录后统一管理你的临时邮箱</h1>
              <p className="mt-4 text-sm leading-7 text-slate-300">绑定多个邮箱地址，跨设备切换收件箱；如果账号拥有角色权限，也会同步 access_token 供后端权限校验使用。</p>
            </div>
            <div className="grid gap-3 text-sm text-slate-300">
              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"><CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400" />登录成功后自动保存用户 JWT。</div>
              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"><CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400" />支持绑定、切换、解绑、转移邮箱地址。</div>
              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"><CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400" />可与管理员入口和角色地址配置联动。</div>
            </div>
          </div>
        </section>}

        <section className={cn("p-5 sm:p-8", compact ? "lg:p-8" : "lg:p-10")}>
          <div className={cn("mb-8", compact && "mb-6")}>
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/25"><UserRound className="h-6 w-6" /></span>
              <div><h2 className="text-2xl font-black tracking-tight">{tab === "login" ? "用户登录" : "创建用户账号"}</h2><p className="mt-1 text-sm text-muted-foreground">登录后统一管理邮箱地址。</p></div>
            </div>
          </div>

          <Card className="border-slate-200/80 shadow-sm">
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1 text-sm dark:bg-slate-900">
                <button className={cn("rounded-xl px-3 py-2.5 font-semibold transition", tab === "login" && "bg-white text-emerald-700 shadow-sm dark:bg-slate-800")} onClick={() => setTab("login")}>登录</button>
                <button className={cn("rounded-xl px-3 py-2.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", tab === "register" && "bg-white text-emerald-700 shadow-sm dark:bg-slate-800")} onClick={() => setTab("register")} disabled={!registrationEnabled}>注册</button>
              </div>

              <div className="space-y-3">
                <label className="block space-y-2"><span className="text-sm font-medium">用户邮箱</span><Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" type="email" autoComplete="email" /></label>
                <label className="block space-y-2"><span className="text-sm font-medium">密码</span><Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="请输入密码" type="password" autoComplete={tab === "login" ? "current-password" : "new-password"} /></label>
                {tab === "register" && needVerify && <label className="block space-y-2"><span className="text-sm font-medium">邮箱验证码</span><div className="flex gap-2"><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" /><Button variant="outline" disabled={sendCode.isPending || verifyTimeout > 0} onClick={() => sendCode.mutate()}>{verifyTimeout > 0 ? `${verifyTimeout}s` : "发送验证码"}</Button></div></label>}
              </div>

              {tab === "login" ? <Button size="lg" className="w-full" disabled={login.isPending} onClick={() => login.mutate()}>{login.isPending ? "登录中..." : "登录用户中心"}</Button> : <Button size="lg" className="w-full" disabled={!registrationEnabled || register.isPending} onClick={() => register.mutate()}>{register.isPending ? "注册中..." : "注册账号"}</Button>}
              {!!oauthProviders.length && <div className="space-y-2"><div className="text-center text-xs text-muted-foreground">或使用第三方登录</div><div className="grid gap-2">{oauthProviders.map((item) => <Button key={item.clientID} variant="outline" disabled>{item.name || "OAuth2"}</Button>)}</div></div>}
              {!registrationEnabled && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">后端当前关闭了普通用户注册。</p>}
              {message && <p className="rounded-xl border bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-200">{message}</p>}
            </CardContent>
          </Card>
        </section>
      </div>
    );
  }

  const rows = addresses.data?.results || [];
  const hasAddressToken = Boolean(getStoredToken());

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">普通用户中心</h1>
          <p className="mt-1 text-sm text-muted-foreground">账号资料、邮箱绑定和角色权限状态。</p>
        </div>
        <div className="flex gap-2"><Button variant="outline" onClick={refresh}><RefreshCw className="h-4 w-4" /> 刷新</Button><Button variant="outline" onClick={logout}><LogOut className="h-4 w-4" /> 退出</Button></div>
      </div>

      {message && <div className="rounded-xl border bg-white p-3 text-sm text-slate-700 shadow-sm dark:bg-slate-950 dark:text-slate-200">{message}</div>}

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
              <div key={item.id} className="rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-950">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0"><div className="break-all font-semibold">{item.name}</div><div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground"><Badge variant="secondary">收件 {item.mail_count ?? 0}</Badge><Badge variant="secondary">发件 {item.send_count ?? 0}</Badge><span>ID #{item.id}</span></div></div>
                  <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => switchAddress.mutate(item.id)}>切换到此邮箱</Button><Button size="sm" variant="outline" onClick={() => setTransferId(item.id)}>转移</Button><Button size="sm" variant="destructive" onClick={() => confirm(`确定解绑 ${item.name}？`) && unbind.mutate(item.id)}>解绑</Button></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {transferId && <Card className="border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20"><CardHeader><CardTitle>转移邮箱地址</CardTitle><CardDescription>转移后该邮箱会从当前账号移到目标用户账号。</CardDescription></CardHeader><CardContent className="space-y-3"><Input value={transferTarget} onChange={(e) => setTransferTarget(e.target.value)} placeholder="目标用户邮箱" /><div className="flex gap-2"><Button variant="destructive" disabled={transfer.isPending} onClick={() => transfer.mutate()}>{transfer.isPending ? "转移中..." : "确认转移"}</Button><Button variant="outline" onClick={() => setTransferId(null)}>取消</Button></div></CardContent></Card>}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5" />用户接口状态</CardTitle><CardDescription>调试用只读摘要，便于确认后端连接是否成功。</CardDescription></CardHeader>
        <CardContent><Textarea readOnly className="min-h-[140px] font-mono text-xs" value={JSON.stringify({ user: userInfo || null, boundAddressCount: rows.length }, null, 2)} /></CardContent>
      </Card>
    </div>
  );
}

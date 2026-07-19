"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { setStoredHeader } from "@/lib/auth/token";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [customAuth, setCustomAuth] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    const value = password.trim();
    if (!value) {
      setError("请输入管理员密码。");
      return;
    }
    setStoredHeader("admin", value);
    setStoredHeader("custom", customAuth.trim() || value);
    window.dispatchEvent(new Event("admin-auth-changed"));
    router.replace("/admin");
  };

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <Card className="w-full max-w-lg overflow-hidden rounded-xl border-slate-200 shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:shadow-none">
        <CardHeader className="space-y-4">
          <Button variant="ghost" size="sm" className="w-fit -ml-2" asChild><Link href="/"><ArrowLeft className="h-4 w-4" />返回首页</Link></Button>
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-brand-600 text-white"><ShieldCheck className="h-5 w-5" /></div>
          <div><CardTitle className="text-2xl">管理员登录</CardTitle><CardDescription className="mt-2 leading-6">管理员权限由后端校验。登录后可管理 Worker、邮件、用户和系统配置。</CardDescription></div>
        </CardHeader>
        <CardContent className="border-t bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <form className="flex flex-col gap-4" onSubmit={submit}>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium">管理员密码</span>
              <span className="relative block">
                <Input type={showPassword ? "text" : "password"} autoFocus autoComplete="current-password" value={password} onChange={(event) => { setPassword(event.target.value); setError(""); }} placeholder="ADMIN_PASSWORDS" className="pr-11" />
                <button type="button" aria-label={showPassword ? "隐藏管理员密码" : "显示管理员密码"} onClick={() => setShowPassword((current) => !current)} className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200">{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
              </span>
            </label>
            <label className="flex flex-col gap-2"><span className="text-sm font-medium">站点访问密码 <span className="font-normal text-muted-foreground">可选</span></span><Input type="password" autoComplete="current-password" value={customAuth} onChange={(event) => setCustomAuth(event.target.value)} placeholder="PASSWORDS，留空时复用管理员密码" /></label>
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
            <div className="flex items-start gap-2 rounded-lg border bg-slate-50 px-3 py-2.5 text-xs leading-5 text-muted-foreground dark:bg-slate-900/40"><KeyRound className="mt-0.5 size-3.5 shrink-0" /><span>登录凭据仅用于当前浏览器访问 Worker 管理接口。</span></div>
            <Button type="submit" className="w-full rounded-lg bg-brand-600 hover:bg-brand-700" disabled={!password.trim()}><ShieldCheck className="h-4 w-4" />进入管理后台</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { setStoredHeader } from "@/lib/auth/token";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    const value = password.trim();
    if (!value) {
      setError("请输入管理员密码。");
      return;
    }
    setStoredHeader("admin", value);
    setStoredHeader("custom", value);
    window.dispatchEvent(new Event("admin-auth-changed"));
    router.replace("/admin");
  };

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <Card className="w-full max-w-md rounded-xl border-slate-200 shadow-xl shadow-slate-200/60 dark:border-slate-800 dark:shadow-none">
        <CardHeader className="space-y-4">
          <Button variant="ghost" size="sm" className="w-fit -ml-2" asChild><Link href="/"><ArrowLeft className="h-4 w-4" />返回首页</Link></Button>
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-emerald-600 text-white"><ShieldCheck className="h-5 w-5" /></div>
          <div><CardTitle className="text-2xl">管理员登录</CardTitle><CardDescription className="mt-2 leading-6">管理员权限由后端校验。登录后可管理 Worker、邮件、用户和系统配置。</CardDescription></div>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="block space-y-2"><span className="text-sm font-medium">管理员密码</span><Input type="password" autoFocus autoComplete="current-password" value={password} onChange={(event) => { setPassword(event.target.value); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") submit(); }} placeholder="请输入管理员密码" /></label>
          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
          <Button className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700" onClick={submit}><ShieldCheck className="h-4 w-4" />进入管理后台</Button>
        </CardContent>
      </Card>
    </main>
  );
}

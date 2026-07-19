"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, CheckCircle2, KeyRound, LockKeyhole, Mail, MailPlus, UserRound, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useOpenSettings } from "@/hooks/use-address";
import { getStoredHeader, getStoredToken } from "@/lib/auth/token";
import { cn } from "@/lib/utils";

const UserPanel = dynamic(() => import("@/components/user/user-panel").then((module) => module.UserPanel), {
  loading: () => <HomeEntryLoading />,
});

const workflowSteps = [
  { step: "01", title: "创建或恢复邮箱", desc: "选择可用域名，或粘贴已有 JWT 凭据。" },
  { step: "02", title: "复制地址等待收信", desc: "地址会保存在当前设备，可随时刷新收件箱。" },
  { step: "03", title: "打开邮件获取内容", desc: "直接查看验证码、正文与附件，远程图片默认阻止。" },
];

export default function HomePage() {
  const { data } = useOpenSettings();
  const [mounted, setMounted] = useState(false);
  const [hasMailbox, setHasMailbox] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [entryMode, setEntryMode] = useState<"mailbox" | "account">("mailbox");

  useEffect(() => {
    const syncAuth = () => {
      setHasMailbox(Boolean(getStoredToken()));
      setHasUser(Boolean(getStoredHeader("user")));
      setHasAdmin(Boolean(getStoredHeader("admin")));
      setMounted(true);
    };
    syncAuth();
    window.addEventListener("storage", syncAuth);
    window.addEventListener("mailbox-token-changed", syncAuth);
    window.addEventListener("admin-auth-changed", syncAuth);
    return () => {
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("mailbox-token-changed", syncAuth);
      window.removeEventListener("admin-auth-changed", syncAuth);
    };
  }, []);

  const title = data?.title || "临时邮箱";
  const domains = data?.domains || [];
  const primaryHref = hasAdmin ? "/admin" : hasMailbox ? "/inbox" : "/addresses";
  const primaryText = hasAdmin ? "进入管理后台" : hasMailbox ? "进入收件箱" : "创建临时邮箱";
  const hasSession = hasMailbox || hasUser || hasAdmin;

  const showAccountLogin = () => {
    setEntryMode("account");
    window.requestAnimationFrame(() => document.getElementById("account")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="返回首页" className="flex items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-white"><Mail className="h-5 w-5" /></span>
          <span><span className="block text-base font-bold tracking-tight">{title}</span><span className="block text-xs text-slate-500">Cloudflare Email Workspace</span></span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          <a href="#features" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">使用说明</a>
          {hasUser && <Link href="/user" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">用户中心</Link>}
          {hasMailbox && <Link href="/inbox" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">收件箱</Link>}
          {!hasAdmin && <Link href="/admin/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">管理员登录</Link>}
          {hasAdmin && <Link href="/admin" className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand-700">管理后台</Link>}
        </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-start gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(420px,0.78fr)] lg:gap-12 lg:py-12">
        <div className="pt-2 lg:pt-7">
          <div className="space-y-4">
            <div className="text-sm font-semibold text-brand-700">Cloudflare 临时邮箱工作台</div>
            <h1 className="max-w-3xl text-3xl font-black leading-tight text-slate-950 sm:text-4xl">创建临时邮箱，立即接收邮件</h1>
            <p className="max-w-2xl text-base leading-7 text-slate-600">无需注册普通用户账号。创建新地址或恢复已有凭据后，即可复制邮箱、刷新收件箱并查看验证码与附件。</p>
          </div>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-5 hover:bg-brand-700"><Link href={primaryHref}>{primaryText}<ArrowRight className="h-5 w-5" /></Link></Button>
            {!hasSession ? <Button size="lg" variant="outline" className="h-11 rounded-lg bg-white px-5 text-slate-950" onClick={showAccountLogin}><UserRound className="h-4 w-4" />登录用户账号</Button> : <Button size="lg" variant="outline" className="h-11 rounded-lg bg-white px-5 text-slate-950" asChild><a href="#features">查看使用流程</a></Button>}
          </div>
          <div className="mt-8 border-t pt-5">
            <div className="mb-2 text-xs font-semibold uppercase text-slate-500">可用邮箱域名</div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-600">
              {domains.length ? domains.slice(0, 5).map((domain) => <span key={domain} className="font-mono">@{domain}</span>) : <span>等待 Worker 返回域名</span>}
            </div>
          </div>
        </div>

        <section id="account" className="scroll-mt-6">
          {!mounted ? <HomeEntryLoading /> : hasSession ? <HomeStatusCard hasMailbox={hasMailbox} hasUser={hasUser} hasAdmin={hasAdmin} /> : <div className="space-y-3"><div role="tablist" aria-label="开始方式" className="grid grid-cols-2 rounded-lg border bg-white p-1"><button type="button" role="tab" aria-selected={entryMode === "mailbox"} onClick={() => setEntryMode("mailbox")} className={cn("h-9 rounded-md px-3 text-sm font-semibold transition", entryMode === "mailbox" ? "bg-slate-950 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-950")}>临时邮箱</button><button type="button" role="tab" aria-selected={entryMode === "account"} onClick={() => setEntryMode("account")} className={cn("h-9 rounded-md px-3 text-sm font-semibold transition", entryMode === "account" ? "bg-slate-950 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-950")}>用户账号</button></div>{entryMode === "mailbox" ? <HomeMailboxStart domains={domains} /> : <UserPanel compact />}</div>}
        </section>
      </section>

      <section id="features" className="border-t bg-white">
        <div className="mx-auto max-w-6xl px-5 py-9 sm:px-8">
          <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between"><h2 className="text-xl font-bold">三步完成收信</h2><p className="text-sm text-slate-500">地址与凭据由你控制，邮件内容默认按隐私优先方式显示。</p></div>
          <ol className="grid border-y md:grid-cols-3 md:divide-x">
            {workflowSteps.map((item) => <li key={item.step} className="flex gap-4 py-5 md:px-6 first:pl-0 last:pr-0"><span className="font-mono text-sm font-bold text-brand-700">{item.step}</span><div><h3 className="font-bold">{item.title}</h3><p className="mt-1.5 text-sm leading-6 text-slate-500">{item.desc}</p></div></li>)}
          </ol>
        </div>
      </section>
    </main>
  );
}

function HomeEntryLoading() {
  return <div aria-busy="true" aria-label="正在读取登录状态" className="h-[430px] animate-pulse rounded-xl border bg-white p-6 shadow-sm"><div className="h-11 w-11 rounded-lg bg-slate-100" /><div className="mt-6 h-6 w-44 rounded bg-slate-100" /><div className="mt-3 h-4 w-64 max-w-full rounded bg-slate-100" /><div className="mt-8 h-11 rounded-lg bg-slate-100" /><div className="mt-3 h-11 rounded-lg bg-slate-100" /></div>;
}

function HomeMailboxStart({ domains }: { domains: string[] }) {
  return <Card className="overflow-hidden border-slate-200 bg-white shadow-lg shadow-slate-200/50"><CardContent className="p-6 sm:p-8"><div className="flex items-start justify-between gap-4"><div><div className="text-sm font-semibold text-brand-700">无需用户账号</div><h2 className="mt-1 text-2xl font-bold">创建或恢复邮箱</h2><p className="mt-2 text-sm leading-6 text-slate-500">邮箱凭据仅保存在当前浏览器。创建后可立即进入收件箱。</p></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand-600 text-white"><MailPlus className="h-5 w-5" /></span></div><div className="mt-6 grid gap-3"><Button size="lg" className="h-11 justify-between" asChild><Link href="/addresses#create-mailbox"><span className="inline-flex items-center gap-2"><MailPlus className="h-4 w-4" />创建新邮箱</span><ArrowRight className="h-4 w-4" /></Link></Button><Button size="lg" variant="outline" className="h-11 justify-between" asChild><Link href="/addresses#restore-mailbox"><span className="inline-flex items-center gap-2"><KeyRound className="h-4 w-4" />恢复已有凭据</span><ArrowRight className="h-4 w-4" /></Link></Button></div><div className="mt-6 flex items-start gap-3 border-t pt-5 text-xs leading-5 text-slate-500"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" /><span>{domains.length ? `当前可用 ${domains.length} 个邮箱域名，创建前可预览完整地址。` : "正在读取可用域名；Worker 返回配置后即可创建地址。"}</span></div></CardContent></Card>;
}

function HomeStatusCard({ hasMailbox, hasUser, hasAdmin }: { hasMailbox: boolean; hasUser: boolean; hasAdmin: boolean }) {
  return (
    <Card className="overflow-hidden border-slate-200 bg-white shadow-lg shadow-slate-200/50">
      <CardContent className="space-y-5 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <div><div className="text-sm text-slate-500">当前状态</div><div className="mt-1 text-2xl font-bold">{hasAdmin ? "管理员已登录" : hasUser ? "账号已登录" : "准备就绪"}</div></div>
          <span className="grid h-11 w-11 place-items-center rounded-lg bg-brand-600 text-white"><Zap className="h-5 w-5" /></span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <StatusItem active={hasUser} title="用户账号" text={hasUser ? "已登录" : "未登录"} />
          <StatusItem active={hasMailbox} title="邮箱凭据" text={hasMailbox ? "已保存" : "待创建"} />
          <StatusItem active={hasAdmin} title="管理员" text={hasAdmin ? "已登录" : "未登录"} />
        </div>
        <div className="rounded-xl border bg-slate-950 p-5 text-slate-100">
          <div className="mb-4 flex items-center gap-2 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" /> 下一步</div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button className="flex-1" asChild><Link href={hasAdmin ? "/admin" : hasMailbox ? "/inbox" : "/addresses"}>{hasAdmin ? "进入管理后台" : hasMailbox ? "打开收件箱" : "创建/恢复邮箱"}</Link></Button>
            <Button className="flex-1 bg-white/10 text-white hover:bg-white/15" variant="outline" asChild><Link href={hasUser ? "/user" : "/addresses"}>{hasUser ? "用户中心" : "管理邮箱地址"}</Link></Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusItem({ active, title, text }: { active: boolean; title: string; text: string }) {
  return <div className="rounded-lg border bg-slate-50 p-4"><div className="flex items-center justify-between"><span className="text-sm text-slate-500">{title}</span>{active ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <LockKeyhole className="h-4 w-4 text-slate-400" />}</div><div className="mt-2 font-semibold">{text}</div></div>;
}

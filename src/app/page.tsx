"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Inbox, Info, LockKeyhole, Mail, RefreshCw, UserRound, X, Zap } from "lucide-react";
import { AdminAuthDialog } from "@/components/admin/admin-auth-dialog";
import { UserPanel } from "@/components/user/user-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useOpenSettings } from "@/hooks/use-address";
import { getStoredHeader, getStoredToken, setStoredHeader } from "@/lib/auth/token";
import { useRouter } from "next/navigation";

const features = [
  { icon: Inbox, title: "专业收件体验", desc: "支持分页、无限滚动、HTML 邮件显示和附件管理。" },
  { icon: UserRound, title: "账号统一管理", desc: "普通用户登录后可绑定多个邮箱，跨设备切换查看。" },
  { icon: RefreshCw, title: "稳定连接 Worker", desc: "保持现有 Cloudflare Worker 接口，前端更清晰易维护。" },
];

export default function HomePage() {
  const router = useRouter();
  const { data } = useOpenSettings();
  const [mounted, setMounted] = useState(false);
  const [hasMailbox, setHasMailbox] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [logoTip, setLogoTip] = useState("");
  const [showAdminDialog, setShowAdminDialog] = useState(false);
  const logoClickRef = useRef({ count: 0, timer: 0 });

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
  const primaryHref = hasAdmin ? "/admin" : hasMailbox ? "/inbox" : hasUser ? "/addresses" : "#account";
  const primaryText = hasAdmin ? "进入管理后台" : hasMailbox ? "进入收件箱" : hasUser ? "创建/恢复邮箱" : "开始使用";

  const openAdminPrompt = () => {
    setLogoTip("");
    setShowAdminDialog(true);
  };

  const submitAdminPassword = async (password: string) => {
    const trimmed = password.trim();
    if (!trimmed) return;
    setStoredHeader("admin", trimmed);
    setStoredHeader("custom", trimmed);
    setHasAdmin(true);
    window.dispatchEvent(new Event("admin-auth-changed"));
    router.push("/admin");
  };

  const handleLogoClick = () => {
    if (hasAdmin) {
      setLogoTip("");
      router.push("/admin");
      return;
    }
    window.clearTimeout(logoClickRef.current.timer);
    logoClickRef.current.count += 1;
    if (logoClickRef.current.count >= 5) {
      logoClickRef.current.count = 0;
      openAdminPrompt();
      return;
    }
    const remain = 5 - logoClickRef.current.count;
    setLogoTip(`再点击 ${remain} 次进入管理员页面`);
    logoClickRef.current.timer = window.setTimeout(() => { logoClickRef.current.count = 0; setLogoTip(""); }, 1800);
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      {logoTip && <div className="fixed left-1/2 top-5 z-[9999] flex w-[min(340px,calc(100vw-32px))] -translate-x-1/2 items-center gap-2 rounded-lg border bg-white px-4 py-3 text-sm text-slate-700 shadow-xl"><Info className="h-4 w-4 shrink-0 text-blue-500" /><span className="min-w-0 flex-1">{logoTip}</span><button type="button" aria-label="关闭提示" onClick={() => setLogoTip("")} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"><X className="h-3.5 w-3.5" /></button></div>}
      <AdminAuthDialog open={showAdminDialog} onOpenChange={setShowAdminDialog} onSubmit={submitAdminPassword} />

      <header className="border-b bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <button type="button" onClick={handleLogoClick} className="flex items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-600 text-white"><Mail className="h-5 w-5" /></span>
          <span><span className="block text-base font-bold tracking-tight">{title}</span><span className="block text-xs text-slate-500">Cloudflare Email Workspace</span></span>
        </button>
        <nav className="hidden items-center gap-1 md:flex">
          <a href="#features" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">使用说明</a>
          {hasUser && <Link href="/user" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">用户中心</Link>}
          {hasMailbox && <Link href="/inbox" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">收件箱</Link>}
          {!hasAdmin && <Link href="/admin/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950">管理员登录</Link>}
          {hasAdmin && <Link href="/admin" className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700">管理后台</Link>}
        </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(420px,0.75fr)] lg:py-16">
        <div className="pt-2 lg:pt-8">
          <div className="space-y-4">
            <h1 className="max-w-3xl text-4xl font-black leading-tight text-slate-950 sm:text-5xl">创建邮箱，立即开始收信</h1>
            <p className="max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">登录账号或恢复已有邮箱凭据。进入工作台后，可直接复制邮箱地址、刷新收件箱并查看验证码和附件。</p>
          </div>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            {!hasAdmin && <Button size="lg" asChild className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-600 px-5 hover:bg-emerald-700"><LinkOrAnchor href={primaryHref}>{primaryText}<ArrowRight className="h-5 w-5" /></LinkOrAnchor></Button>}
            <Button size="lg" variant={hasAdmin ? "default" : "outline"} className="h-11 rounded-lg bg-white px-5 text-slate-950" asChild><a href="#features">了解使用流程</a></Button>
          </div>
          <div className="mt-8 border-t pt-5">
            <div className="mb-2 text-xs font-semibold uppercase text-slate-500">可用邮箱域名</div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-600">
              {domains.length ? domains.slice(0, 5).map((domain) => <span key={domain} className="font-mono">@{domain}</span>) : <span>等待 Worker 返回域名</span>}
            </div>
          </div>
        </div>

        <section id="account" className="scroll-mt-6">
          {!mounted ? <HomeStatusCard hasMailbox={false} hasUser={false} hasAdmin={false} /> : hasAdmin ? <HomeStatusCard hasMailbox={hasMailbox} hasUser={hasUser} hasAdmin={hasAdmin} /> : hasUser ? <HomeStatusCard hasMailbox={hasMailbox} hasUser={hasUser} hasAdmin={hasAdmin} /> : <UserPanel compact />}
        </section>
      </section>

      <section id="features" className="border-t bg-white">
        <div className="mx-auto grid max-w-6xl px-5 py-10 sm:px-8 md:grid-cols-3 md:divide-x">
          {features.map((item) => <div key={item.title} className="py-5 md:px-7 md:py-2 first:pl-0 last:pr-0"><div className="mb-4 grid h-10 w-10 place-items-center rounded-lg bg-emerald-50 text-emerald-700"><item.icon className="h-5 w-5" /></div><h3 className="font-bold">{item.title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{item.desc}</p></div>)}
        </div>
      </section>
    </main>
  );
}

function LinkOrAnchor({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  if (href.startsWith("#")) return <a href={href} className={className}>{children}</a>;
  return <Link href={href} className={className}>{children}</Link>;
}

function HomeStatusCard({ hasMailbox, hasUser, hasAdmin }: { hasMailbox: boolean; hasUser: boolean; hasAdmin: boolean }) {
  return (
    <Card className="overflow-hidden border-slate-200 bg-white shadow-lg shadow-slate-200/50">
      <CardContent className="space-y-5 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <div><div className="text-sm text-slate-500">当前状态</div><div className="mt-1 text-2xl font-bold">{hasAdmin ? "管理员已登录" : hasUser ? "账号已登录" : "准备就绪"}</div></div>
          <span className="grid h-11 w-11 place-items-center rounded-lg bg-emerald-600 text-white"><Zap className="h-5 w-5" /></span>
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
            <Button className="flex-1 bg-white/10 text-white hover:bg-white/15" variant="outline" asChild><Link href={hasUser ? "/user" : "/"}>{hasUser ? "用户中心" : "返回首页"}</Link></Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusItem({ active, title, text }: { active: boolean; title: string; text: string }) {
  return <div className="rounded-lg border bg-slate-50 p-4"><div className="flex items-center justify-between"><span className="text-sm text-slate-500">{title}</span>{active ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <LockKeyhole className="h-4 w-4 text-slate-400" />}</div><div className="mt-2 font-semibold">{text}</div></div>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Inbox, Info, LockKeyhole, Mail, RefreshCw, Sparkles, UserRound, X, Zap } from "lucide-react";
import { AdminAuthDialog } from "@/components/admin/admin-auth-dialog";
import { UserPanel } from "@/components/user/user-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,#d1fae5,transparent_32%),linear-gradient(135deg,#f8fafc_0%,#eef2ff_52%,#ecfeff_100%)] text-slate-950">
      {logoTip && <div className="fixed left-1/2 top-5 z-[9999] flex w-[340px] -translate-x-1/2 items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm text-slate-700 shadow-xl"><Info className="h-4 w-4 shrink-0 text-blue-500" /><span className="min-w-0 flex-1">{logoTip}</span><button type="button" onClick={() => setLogoTip("")} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-3.5 w-3.5" /></button></div>}
      <AdminAuthDialog open={showAdminDialog} onOpenChange={setShowAdminDialog} onSubmit={submitAdminPassword} />

      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <button type="button" onClick={handleLogoClick} className="flex items-center gap-3 text-left">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/25"><Mail className="h-5 w-5" /></span>
          <span><span className="block text-base font-bold tracking-tight">{title}</span><span className="block text-xs text-slate-500">Cloudflare Email Workspace</span></span>
        </button>
        <nav className="hidden items-center gap-1 rounded-2xl border border-white/70 bg-white/60 p-1 shadow-sm backdrop-blur md:flex">
          <a href="#features" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-950">功能亮点</a>
          {hasUser && <Link href="/user" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-950">用户中心</Link>}
          {hasMailbox && <Link href="/inbox" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-950">收件箱</Link>}
          {hasAdmin && <Link href="/admin" className="rounded-xl bg-emerald-500 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600">管理后台</Link>}
        </nav>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-14 pt-10 sm:px-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(420px,0.82fr)] lg:pb-20 lg:pt-16">
        <div className="space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/75 px-3 py-1 text-sm font-medium text-emerald-700 shadow-sm backdrop-blur"><Sparkles className="h-4 w-4" /> 新版独立前端</div>
          <div className="space-y-5">
            <h1 className="max-w-4xl text-4xl font-black tracking-[-0.045em] text-slate-950 sm:text-5xl lg:text-6xl">更清晰、更专业的临时邮箱工作台</h1>
            <p className="max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">首页聚焦一个流程：登录账号、创建或恢复邮箱、进入收件箱。管理员入口仍保留为隐藏 LOGO 连点流程，普通用户不会看到后台入口。</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            {!hasAdmin && <Button size="lg" asChild className="h-12 rounded-2xl px-6 shadow-xl shadow-emerald-500/20"><LinkOrAnchor href={primaryHref}>{primaryText}<ArrowRight className="h-5 w-5" /></LinkOrAnchor></Button>}
            <Button size="lg" variant={hasAdmin ? "default" : "outline"} className="h-12 rounded-2xl bg-white/75 px-6 text-slate-950 hover:bg-white" asChild><a href="#features">查看功能</a></Button>
          </div>
          <div className="flex flex-wrap gap-2 text-sm text-slate-500">
            {domains.length ? domains.slice(0, 5).map((domain) => <Badge key={domain} variant="secondary" className="rounded-full bg-white/70">@{domain}</Badge>) : <Badge variant="secondary" className="rounded-full bg-white/70">等待 Worker 返回域名</Badge>}
          </div>
        </div>

        <section id="account" className="scroll-mt-6">
          {!mounted ? <HomeStatusCard hasMailbox={false} hasUser={false} hasAdmin={false} /> : hasAdmin ? <HomeStatusCard hasMailbox={hasMailbox} hasUser={hasUser} hasAdmin={hasAdmin} /> : hasUser ? <HomeStatusCard hasMailbox={hasMailbox} hasUser={hasUser} hasAdmin={hasAdmin} /> : <UserPanel compact />}
        </section>
      </section>

      <section id="features" className="mx-auto grid max-w-7xl gap-4 px-5 pb-16 sm:px-8 md:grid-cols-3">
        {features.map((item) => <Card key={item.title} className="border-white/70 bg-white/75 shadow-sm backdrop-blur"><CardContent className="p-5"><div className="mb-4 grid h-11 w-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><item.icon className="h-5 w-5" /></div><h3 className="font-bold">{item.title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{item.desc}</p></CardContent></Card>)}
      </section>
    </main>
  );
}

function LinkOrAnchor({ href, children }: { href: string; children: React.ReactNode }) {
  if (href.startsWith("#")) return <a href={href}>{children}</a>;
  return <Link href={href}>{children}</Link>;
}

function HomeStatusCard({ hasMailbox, hasUser, hasAdmin }: { hasMailbox: boolean; hasUser: boolean; hasAdmin: boolean }) {
  return (
    <Card className="relative overflow-hidden border-white/70 bg-white/85 shadow-2xl shadow-slate-200/80 backdrop-blur">
      <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-emerald-200/60 blur-3xl" />
      <CardContent className="relative space-y-5 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <div><div className="text-sm text-slate-500">当前状态</div><div className="mt-1 text-2xl font-bold">{hasAdmin ? "管理员已登录" : hasUser ? "账号已登录" : "准备就绪"}</div></div>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500 text-white"><Zap className="h-6 w-6" /></span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <StatusItem active={hasUser} title="用户账号" text={hasUser ? "已登录" : "未登录"} />
          <StatusItem active={hasMailbox} title="邮箱凭据" text={hasMailbox ? "已保存" : "待创建"} />
          <StatusItem active={hasAdmin} title="管理员" text={hasAdmin ? "已登录" : "未登录"} />
        </div>
        <div className="rounded-2xl border bg-slate-950 p-5 text-slate-100 shadow-inner">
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
  return <div className="rounded-2xl border bg-white/80 p-4"><div className="flex items-center justify-between"><span className="text-sm text-slate-500">{title}</span>{active ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <LockKeyhole className="h-4 w-4 text-slate-400" />}</div><div className="mt-2 font-semibold">{text}</div></div>;
}

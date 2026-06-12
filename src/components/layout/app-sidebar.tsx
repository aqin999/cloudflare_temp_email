"use client";

import { BarChart3, ChevronDown, Database, Home, Inbox, Info, Mail, MailPlus, Moon, Plus, Send, Settings, Shield, Sun, UserRound, Webhook, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AdminAuthDialog } from "@/components/admin/admin-auth-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMailboxStore } from "@/stores/mailbox-store";
import { useOpenSettings } from "@/hooks/use-address";
import { getStoredHeader, getStoredToken, setStoredHeader } from "@/lib/auth/token";

type SidebarView = "home" | "inbox" | "sent" | "compose" | "addresses" | "attachments" | "user" | "settings" | "admin";

const routeMap: Record<Exclude<SidebarView, "compose">, string> = {
  home: "/",
  inbox: "/inbox",
  sent: "/send",
  addresses: "/addresses",
  attachments: "/attachments",
  user: "/user",
  settings: "/settings",
  admin: "/admin",
};


const adminGroups: Array<{ title: string; items: Array<{ href: string; label: string; icon: typeof BarChart3 }> }> = [
  { title: "总览", items: [{ href: "/admin", label: "概览", icon: BarChart3 }] },
  {
    title: "邮箱管理",
    items: [
      { href: "/admin/address", label: "邮箱地址", icon: Database },
      { href: "/admin/new_address", label: "创建邮箱", icon: MailPlus },
    ],
  },
  {
    title: "邮件管理",
    items: [
      { href: "/admin/mails", label: "所有邮件", icon: Inbox },
      { href: "/admin/mails_unknow", label: "未知邮件", icon: Inbox },
      { href: "/admin/sendbox", label: "发件箱", icon: Send },
    ],
  },
  {
    title: "系统配置",
    items: [
      { href: "/admin/worker", label: "Worker 配置", icon: Settings },
      { href: "/admin/advanced", label: "高级功能", icon: Webhook },
    ],
  },
];

const navItems: Array<{ key: Exclude<SidebarView, "compose" | "admin">; label: string; icon: typeof Inbox; requireMailbox?: boolean; requireUser?: boolean }> = [
  { key: "home", label: "首页", icon: Home },
  { key: "inbox", label: "收件箱", icon: Inbox, requireMailbox: true },
  { key: "sent", label: "发件箱", icon: Send, requireMailbox: true },
  { key: "addresses", label: "邮箱地址", icon: Mail },
  { key: "attachments", label: "附件管理", icon: Mail, requireMailbox: true },
  { key: "user", label: "普通用户", icon: UserRound, requireUser: true },
  { key: "settings", label: "设置", icon: Settings },
];

export function AppSidebar({ active = "inbox", onNavigate, onCompose }: { active?: string; onNavigate?: (view: SidebarView) => void; onCompose?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data } = useOpenSettings();
  const darkMode = useMailboxStore((state) => state.darkMode);
  const toggleDarkMode = useMailboxStore((state) => state.toggleDarkMode);
  const logoClickRef = useRef({ count: 0, timer: 0 });
  const [logoTip, setLogoTip] = useState("");
  const [hasAdmin, setHasAdmin] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [hasMailbox, setHasMailbox] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [showAdminDialog, setShowAdminDialog] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(() => typeof window !== "undefined" ? localStorage.getItem("admin-menu-open") === "1" : false);

  useEffect(() => {
    const syncAuth = () => { const mailbox = Boolean(getStoredToken()); const user = Boolean(getStoredHeader("user")); const admin = Boolean(getStoredHeader("admin")); setHasAdmin(admin); setHasMailbox(mailbox); setHasUser(user); setHasSession(mailbox || user || admin); };
    setMounted(true);
    syncAuth();
    window.addEventListener("storage", syncAuth);
    window.addEventListener("admin-auth-changed", syncAuth);
    window.addEventListener("mailbox-token-changed", syncAuth);
    return () => {
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("admin-auth-changed", syncAuth);
      window.removeEventListener("mailbox-token-changed", syncAuth);
    };
  }, []);

  useEffect(() => {
    if (active === "admin") setAdminMenuOpen(true);
  }, [active]);

  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem("admin-menu-open", adminMenuOpen ? "1" : "0");
  }, [adminMenuOpen]);

  const handleNavigate = (view: Exclude<SidebarView, "compose">) => {
    onNavigate?.(view);
    router.push(routeMap[view]);
  };

  const handleCompose = () => {
    onCompose?.();
    router.push("/compose");
  };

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
    await queryClient.removeQueries({ queryKey: ["admin"] });
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    onNavigate?.("admin");
    router.push("/admin");
  };

  const handleLogoClick = () => {
    window.clearTimeout(logoClickRef.current.timer);
    if (hasAdmin) {
      logoClickRef.current.count = 0;
      setLogoTip("");
      onNavigate?.("admin");
      router.push("/admin");
      return;
    }
    logoClickRef.current.count += 1;
    if (logoClickRef.current.count >= 5) {
      logoClickRef.current.count = 0;
      void openAdminPrompt();
      return;
    }
    const remain = 5 - logoClickRef.current.count;
    setLogoTip(`再点击 ${remain} 次进入管理员页面`);
    logoClickRef.current.timer = window.setTimeout(() => { logoClickRef.current.count = 0; setLogoTip(""); }, 1800);
  };

  return (
    <aside className="relative hidden h-screen w-44 shrink-0 border-r bg-white/90 backdrop-blur-xl xl:flex xl:flex-col dark:bg-slate-950/90">
      <button type="button" onClick={handleLogoClick} className="flex h-16 w-full items-center gap-2 border-b px-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-900" title="">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-emerald-500 text-white shadow-sm">
          <Mail className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{data?.title || "临时邮箱"}</div>
          <div className="truncate text-xs text-muted-foreground">Cloudflare 邮件服务</div>
        </div>
      </button>



      {mounted && logoTip ? createPortal(<div className="fixed left-1/2 top-5 z-[9999] flex w-[340px] -translate-x-1/2 items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm text-slate-700 shadow-xl dark:bg-slate-950 dark:text-slate-200"><Info className="h-4 w-4 shrink-0 text-blue-500" /><span className="min-w-0 flex-1">{logoTip}</span><button type="button" onClick={() => setLogoTip("")} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-900"><X className="h-3.5 w-3.5" /></button></div>, document.body) : null}
      <AdminAuthDialog open={mounted && showAdminDialog} onOpenChange={setShowAdminDialog} onSubmit={submitAdminPassword} />

      {hasSession && <div className="p-3">
        <Button className="w-full justify-start rounded-xl" onClick={handleCompose}>
          <Plus className="h-4 w-4" /> 写邮件
        </Button>
      </div>}

      <nav className="space-y-1 px-2 pt-1">
        {navItems.filter((item) => item.key === "home" || hasAdmin || (item.requireMailbox ? hasMailbox || hasUser : item.requireUser ? hasUser : hasSession)).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNavigate(item.key)}
              className={cn(
                "flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-slate-100 hover:text-slate-950 dark:hover:bg-slate-900 dark:hover:text-white",
                active === item.key && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
        {hasAdmin && <div className="space-y-1">
          <button type="button" onClick={() => { if (active !== "admin") { onNavigate?.("admin"); router.push("/admin"); setAdminMenuOpen(true); } else setAdminMenuOpen((value) => !value); }} className={cn("flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-slate-100 hover:text-slate-950 dark:hover:bg-slate-900 dark:hover:text-white", active === "admin" && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300")}><Shield className="h-4 w-4" /><span className="min-w-0 flex-1 text-left">管理员</span><ChevronDown className={cn("h-3.5 w-3.5 transition-transform", adminMenuOpen && "rotate-180")} /></button>
          {adminMenuOpen && <div className="ml-3 space-y-3 border-l border-emerald-100 pl-2 dark:border-emerald-900/50">
            {adminGroups.map((group) => <div key={group.title} className="space-y-1"><div className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">{group.title}</div>{group.items.map((item) => { const Icon = item.icon; const selected = pathname === item.href || (item.href === "/admin" && pathname === "/admin/"); return <button key={item.href} type="button" onClick={() => router.push(item.href)} className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition hover:bg-slate-100 hover:text-slate-950 dark:hover:bg-slate-900 dark:hover:text-white", selected && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300")}><Icon className="h-3.5 w-3.5" /><span className="truncate">{item.label}</span></button>; })}</div>)}
          </div>}
        </div>}
      </nav>

      <div className="mt-auto space-y-2 p-3 text-xs text-muted-foreground">
        <Button variant="ghost" className="w-full justify-start" onClick={toggleDarkMode}>
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />} {darkMode ? "浅色模式" : "深色模式"}
        </Button>
      </div>
    </aside>
  );
}

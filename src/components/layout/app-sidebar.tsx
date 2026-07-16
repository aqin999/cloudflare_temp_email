"use client";

import {
  BarChart3,
  ChevronDown,
  CircleAlert,
  Database,
  Home,
  Inbox,
  Mail,
  MailPlus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Plus,
  Send,
  Settings,
  Shield,
  Sun,
  UserRound,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useMailboxStore } from "@/stores/mailbox-store";
import { useOpenSettings } from "@/hooks/use-address";
import { getStoredHeader, getStoredToken } from "@/lib/auth/token";

type SidebarView = "home" | "inbox" | "sent" | "compose" | "addresses" | "attachments" | "user" | "settings" | "admin";

type NavItem = {
  key: Exclude<SidebarView, "compose" | "admin">;
  label: string;
  icon: LucideIcon;
  requireMailbox?: boolean;
  requireUser?: boolean;
};

type AdminItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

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

const navGroups: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "工作区",
    items: [
      { key: "home", label: "首页", icon: Home },
      { key: "inbox", label: "收件箱", icon: Inbox, requireMailbox: true },
      { key: "sent", label: "发件箱", icon: Send, requireMailbox: true },
    ],
  },
  {
    title: "管理",
    items: [
      { key: "addresses", label: "邮箱地址", icon: Mail },
      { key: "attachments", label: "附件管理", icon: Paperclip, requireMailbox: true },
      { key: "user", label: "普通用户", icon: UserRound, requireUser: true },
      { key: "settings", label: "设置", icon: Settings },
    ],
  },
];

const adminGroups: Array<{ title: string; items: AdminItem[] }> = [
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
      { href: "/admin/mails_unknow", label: "未知邮件", icon: CircleAlert },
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

function normalizePath(pathname: string | null) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function CollapsedTooltip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>{label}</TooltipContent>
    </Tooltip>
  );
}

function SidebarLink({
  label,
  icon: Icon,
  selected,
  collapsed,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  selected?: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        "group relative flex h-10 w-full items-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500",
        collapsed ? "justify-center px-0" : "gap-3 px-3",
        selected
          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white",
      )}
    >
      {selected && <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-emerald-600 dark:bg-emerald-400" />}
      <Icon className={cn("h-[18px] w-[18px] shrink-0", selected ? "text-emerald-700 dark:text-emerald-300" : "text-slate-500 group-hover:text-slate-800 dark:text-slate-500 dark:group-hover:text-slate-200")} />
      {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{label}</span>}
    </button>
  );

  return collapsed ? <CollapsedTooltip label={label}>{button}</CollapsedTooltip> : button;
}

function SidebarUtility({
  label,
  icon: Icon,
  collapsed,
  onClick,
  pressed,
}: {
  label: string;
  icon: LucideIcon;
  collapsed: boolean;
  onClick: () => void;
  pressed?: boolean;
}) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-label={collapsed ? label : undefined}
      aria-pressed={pressed}
      className={cn(
        "flex h-9 w-full items-center rounded-md text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white",
        collapsed ? "justify-center px-0" : "gap-3 px-3",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );

  return collapsed ? <CollapsedTooltip label={label}>{button}</CollapsedTooltip> : button;
}

export function AppSidebar({ active = "inbox", onNavigate, onCompose }: { active?: string; onNavigate?: (view: SidebarView) => void; onCompose?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data } = useOpenSettings();
  const darkMode = useMailboxStore((state) => state.darkMode);
  const toggleDarkMode = useMailboxStore((state) => state.toggleDarkMode);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [hasMailbox, setHasMailbox] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      const mailbox = Boolean(getStoredToken());
      const user = Boolean(getStoredHeader("user"));
      const admin = Boolean(getStoredHeader("admin"));
      setHasAdmin(admin);
      setHasMailbox(mailbox);
      setHasUser(user);
      setHasSession(mailbox || user || admin);
    };

    syncAuth();
    setCollapsed(localStorage.getItem("sidebar-collapsed") === "1");
    setAdminMenuOpen(localStorage.getItem("admin-menu-open") === "1");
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
    localStorage.setItem("admin-menu-open", adminMenuOpen ? "1" : "0");
  }, [adminMenuOpen]);

  const handleNavigate = (view: Exclude<SidebarView, "compose">) => {
    onNavigate?.(view);
    router.push(routeMap[view]);
  };

  const handleCompose = () => {
    onCompose?.();
    router.push("/compose");
  };

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      localStorage.setItem("sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  };

  const toggleAdminMenu = () => {
    if (collapsed) {
      setCollapsed(false);
      localStorage.setItem("sidebar-collapsed", "0");
      setAdminMenuOpen(true);
    }
    if (active !== "admin") {
      onNavigate?.("admin");
      router.push("/admin");
      setAdminMenuOpen(true);
      return;
    }
    if (!collapsed) setAdminMenuOpen((current) => !current);
  };

  const canShowItem = (item: NavItem) => item.key === "home"
    || hasAdmin
    || (item.requireMailbox ? hasMailbox || hasUser : item.requireUser ? hasUser : hasSession);
  const currentPath = normalizePath(pathname);
  const sessionLabel = hasAdmin ? "管理员会话" : hasUser ? "用户会话" : hasMailbox ? "邮箱会话" : "未登录";

  return (
    <TooltipProvider delayDuration={250}>
      <aside
        data-collapsed={collapsed}
        className={cn(
          "relative hidden h-screen shrink-0 border-r bg-white transition-[width] duration-200 xl:flex xl:flex-col dark:bg-slate-950",
          collapsed ? "w-[76px]" : "w-60",
        )}
      >
        <div className={cn("flex h-16 shrink-0 items-center border-b", collapsed ? "justify-center px-2" : "gap-2 px-3")}>
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            aria-label="打开首页"
            className={cn(
              "flex min-w-0 items-center rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
              collapsed ? "justify-center" : "flex-1 gap-2.5",
            )}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white shadow-sm">
              <Mail className="h-5 w-5" />
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-slate-950 dark:text-white">{data?.title || "临时邮箱"}</span>
                <span className="block truncate text-xs text-slate-500 dark:text-slate-400">邮件工作台</span>
              </span>
            )}
          </button>
          {!collapsed && (
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-slate-500" onClick={toggleCollapsed} aria-label="收起侧栏" title="收起侧栏">
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          )}
        </div>

        {hasSession && (
          <div className={cn("shrink-0", collapsed ? "px-3 py-3" : "px-3 pb-2 pt-3")}>
            {collapsed ? (
              <CollapsedTooltip label="写邮件">
                <Button size="icon" className="h-10 w-full rounded-md bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400" onClick={handleCompose} aria-label="写邮件" aria-current={active === "compose" ? "page" : undefined}>
                  <Plus className="h-4 w-4" />
                </Button>
              </CollapsedTooltip>
            ) : (
              <Button className="h-10 w-full justify-start rounded-md bg-emerald-600 px-3 text-white shadow-sm hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400" onClick={handleCompose} aria-current={active === "compose" ? "page" : undefined}>
                <Plus className="h-4 w-4" />
                写邮件
              </Button>
            )}
          </div>
        )}

        <nav aria-label="主导航" className={cn("min-h-0 flex-1 overflow-y-auto pb-4 [scrollbar-width:thin]", collapsed ? "space-y-3 px-3" : "px-2")}>
          {navGroups.map((group) => {
            const visibleItems = group.items.filter(canShowItem);
            if (!visibleItems.length) return null;
            return (
              <div key={group.title} className={cn(collapsed ? "space-y-1" : "pb-2")}>
                {!collapsed && <div className="px-3 pb-1 pt-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">{group.title}</div>}
                <div className="space-y-1">
                  {visibleItems.map((item) => (
                    <SidebarLink
                      key={item.key}
                      label={item.label}
                      icon={item.icon}
                      selected={active === item.key}
                      collapsed={collapsed}
                      onClick={() => handleNavigate(item.key)}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {hasAdmin && (
            <div className={cn("border-t", collapsed ? "pt-3" : "mx-1 pt-2")}>
              {collapsed ? (
                <SidebarLink label="管理员" icon={Shield} selected={active === "admin"} collapsed onClick={toggleAdminMenu} />
              ) : (
                <>
                  <button
                    type="button"
                    onClick={toggleAdminMenu}
                    aria-expanded={adminMenuOpen}
                    className={cn(
                      "relative flex h-10 w-full items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500",
                      active === "admin"
                        ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white",
                    )}
                  >
                    {active === "admin" && <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-emerald-600 dark:bg-emerald-400" />}
                    <Shield className="h-[18px] w-[18px] shrink-0" />
                    <span className="min-w-0 flex-1 text-left">管理员</span>
                    <ChevronDown className={cn("h-4 w-4 text-slate-400 transition-transform", adminMenuOpen && "rotate-180")} />
                  </button>

                  {adminMenuOpen && (
                    <div className="ml-4 mt-2 space-y-3 border-l pl-3">
                      {adminGroups.map((group) => (
                        <div key={group.title} className="space-y-1">
                          <div className="px-2 text-[10px] font-medium text-slate-400 dark:text-slate-500">{group.title}</div>
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            const selected = currentPath === item.href;
                            return (
                              <button
                                key={item.href}
                                type="button"
                                onClick={() => router.push(item.href)}
                                aria-current={selected ? "page" : undefined}
                                className={cn(
                                  "flex h-8 w-full items-center gap-2 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500",
                                  selected
                                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white",
                                )}
                              >
                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{item.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </nav>

        <div className={cn("shrink-0 border-t", collapsed ? "space-y-1 p-3" : "space-y-1 p-2")}>
          {!collapsed && hasSession && (
            <div className="flex h-8 items-center gap-2 px-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="truncate">{sessionLabel}</span>
            </div>
          )}
          {!hasAdmin && (
            <SidebarUtility label="管理员登录" icon={Shield} collapsed={collapsed} onClick={() => router.push("/admin/login")} />
          )}
          <SidebarUtility label={darkMode ? "切换到浅色模式" : "切换到深色模式"} icon={darkMode ? Sun : Moon} collapsed={collapsed} onClick={toggleDarkMode} pressed={darkMode} />
          {collapsed && <SidebarUtility label="展开侧栏" icon={PanelLeftOpen} collapsed onClick={toggleCollapsed} />}
        </div>
      </aside>
    </TooltipProvider>
  );
}

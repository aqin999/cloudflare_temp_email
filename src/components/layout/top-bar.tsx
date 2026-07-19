"use client";

import { Check, Command, Copy, MailPlus, RefreshCw, Search, Settings, ShieldCheck, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type ConnectionState = "online" | "syncing" | "error" | "idle";

type TopBarProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  title?: string;
  onOpenCommand?: () => void;
  searchEnabled?: boolean;
  searchPlaceholder?: string;
  showRefresh?: boolean;
  address?: string;
  connectionState?: ConnectionState;
  copied?: boolean;
  onCopyAddress?: () => void | Promise<void>;
  onManageAddresses?: () => void;
  onOpenSettings?: () => void;
  onOpenUser?: () => void;
  onOpenAdmin?: () => void;
};

const statusMap: Record<ConnectionState, { label: string; dot: string }> = {
  online: { label: "连接正常", dot: "bg-emerald-500" },
  syncing: { label: "正在同步", dot: "animate-pulse bg-amber-500" },
  error: { label: "连接异常", dot: "bg-red-500" },
  idle: { label: "未选择地址", dot: "bg-slate-400" },
};

export function TopBar({
  query,
  onQueryChange,
  onRefresh,
  refreshing = false,
  title = "自用自建邮箱",
  onOpenCommand,
  searchEnabled = true,
  searchPlaceholder = "搜索发件人、主题或正文",
  showRefresh = true,
  address = "",
  connectionState = "idle",
  copied = false,
  onCopyAddress,
  onManageAddresses,
  onOpenSettings,
  onOpenUser,
  onOpenAdmin,
}: TopBarProps) {
  const status = statusMap[connectionState];

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-[#f3f6fa] px-3 dark:border-slate-800 dark:bg-slate-950 sm:px-4 lg:px-5">
      <div className="min-w-0 flex-1 sm:flex-none sm:w-44 lg:w-52">
        <div className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{title}</div>
        <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", status.dot)} />
          <span className="truncate">{status.label}</span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-2">
        {searchEnabled ? (
          <div className="relative hidden min-w-40 max-w-3xl flex-1 sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="搜索邮件"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={searchPlaceholder}
              className="h-10 rounded-lg border-slate-200 bg-white pl-9 pr-10 shadow-none dark:border-slate-800 dark:bg-slate-900"
            />
            {query && (
              <button type="button" aria-label="清除搜索" onClick={() => onQueryChange("")} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-white">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : <div className="hidden flex-1 sm:block" />}

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {address && (
            <div className="hidden min-w-0 items-center gap-1.5 2xl:flex 2xl:max-w-72">
              <div className="min-w-0 text-right">
                <div className="truncate font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">{address}</div>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => void onCopyAddress?.()} aria-label={copied ? "邮箱地址已复制" : "复制当前邮箱地址"} title={copied ? "已复制" : "复制地址"}>
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          )}

          <Button type="button" variant="outline" size="icon" className="h-9 w-9 rounded-lg bg-white dark:bg-slate-950" onClick={onOpenCommand} aria-label="打开快速操作" title="快速操作">
            <Command className="h-4 w-4" />
          </Button>
          {showRefresh && (
            <Button type="button" variant="outline" onClick={onRefresh} disabled={refreshing} className="h-9 rounded-lg bg-white px-3 dark:bg-slate-950" size="sm" aria-label={refreshing ? "刷新中" : "刷新当前页面"}>
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
              <span className="hidden xl:inline">{refreshing ? "刷新中" : "刷新"}</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-9 rounded-lg px-2.5" aria-label="打开账户菜单">
                <UserRound className="h-4 w-4" />
                <span className="hidden xl:inline">账户</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>邮箱工作台</DropdownMenuLabel>
              {onOpenUser && <DropdownMenuItem onSelect={onOpenUser}><UserRound className="h-4 w-4" />用户中心</DropdownMenuItem>}
              {onManageAddresses && <DropdownMenuItem onSelect={onManageAddresses}><MailPlus className="h-4 w-4" />邮箱地址</DropdownMenuItem>}
              {onOpenSettings && <DropdownMenuItem onSelect={onOpenSettings}><Settings className="h-4 w-4" />偏好设置</DropdownMenuItem>}
              {onOpenAdmin && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={onOpenAdmin}><ShieldCheck className="h-4 w-4" />管理后台</DropdownMenuItem></>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

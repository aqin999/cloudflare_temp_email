"use client";

import { Command, RefreshCw, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type TopBarProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  title?: string;
  refreshNote?: string;
  onOpenCommand?: () => void;
  searchEnabled?: boolean;
  showRefresh?: boolean;
};

export function TopBar({ query, onQueryChange, onRefresh, refreshing = false, title = "自用自建邮箱", refreshNote = "", onOpenCommand, searchEnabled = true, showRefresh = true }: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-white px-3 dark:bg-slate-950 sm:px-4 lg:px-6">
      <div className="min-w-0 flex-1 sm:flex-none sm:w-44 lg:w-56">
        <div className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{title}</div>
        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">邮箱工作台</div>
      </div>
      {searchEnabled ? <div className="relative hidden flex-1 sm:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="搜索邮件"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="搜索当前页面邮件：主题、发件人或正文"
            className="h-10 rounded-xl bg-slate-50 pl-9 pr-10 shadow-none dark:bg-slate-900"
          />
          {query && <button type="button" aria-label="清除搜索" onClick={() => onQueryChange("")} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition hover:bg-slate-200 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:hover:bg-slate-800 dark:hover:text-white"><X className="h-3.5 w-3.5" /></button>}
        </div> : <div className="hidden flex-1 sm:block" />}
      {refreshNote && <span className="hidden max-w-[360px] truncate text-xs text-muted-foreground lg:inline">{refreshNote}</span>}
      <Button type="button" variant="outline" size="icon" className="h-9 w-9 rounded-lg" onClick={onOpenCommand} aria-label="打开快速操作" title="快速操作"><Command className="h-4 w-4" /></Button>
      {showRefresh && <Button type="button" variant="outline" onClick={onRefresh} disabled={refreshing} className="rounded-lg" size="sm" aria-label={refreshing ? "刷新中" : "刷新当前页面"}>
        <RefreshCw className="h-4 w-4" />
        <span className="hidden sm:inline">{refreshing ? "刷新中" : "刷新"}</span>
      </Button>}
    </header>
  );
}

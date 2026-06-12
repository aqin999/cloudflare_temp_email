"use client";

import { RefreshCw, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type TopBarProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  title?: string;
  refreshNote?: string;
};

export function TopBar({ query, onQueryChange, onRefresh, refreshing = false, title: _title = "自用自建邮箱", refreshNote = "" }: TopBarProps) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-white/85 px-3 backdrop-blur dark:bg-slate-950/85 sm:px-4 lg:px-6">
      <div className="relative hidden flex-1 sm:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="搜索当前页面邮件：主题、发件人或正文"
          className="h-10 rounded-xl bg-slate-50 pl-9 shadow-none dark:bg-slate-900"
        />
      </div>
      {refreshNote && <span className="hidden max-w-[360px] truncate text-xs text-muted-foreground lg:inline">{refreshNote}</span>}
      <Button type="button" variant="outline" onClick={onRefresh} disabled={refreshing} className="rounded-xl" size="sm">
        <RefreshCw className="h-4 w-4" />
        <span className="hidden sm:inline">{refreshing ? "刷新中" : "刷新"}</span>
      </Button>
    </header>
  );
}

"use client";

import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function ErrorBox({ message, title = "操作失败" }: { message: string; title?: string }) {
  return <Alert variant="destructive"><AlertTitle>{title}</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>;
}

export function LoadingText({ text = "加载中...", className = "" }: { text?: string; className?: string }) {
  return <div className={`flex items-center gap-2 p-6 text-sm text-muted-foreground ${className}`}><RefreshCw className="h-4 w-4 animate-spin" /> {text}</div>;
}

export function EmptyText({ text }: { text: string }) {
  return <div className="m-3 rounded-2xl border border-dashed bg-slate-50/70 p-8 text-center text-sm text-muted-foreground dark:bg-slate-900/30">{text}</div>;
}

export function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void; onPageSizeChange: (size: number) => void }) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const hasPrev = page > 1;
  const hasNext = page * pageSize < total;
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-t bg-white/95 px-3 text-xs text-muted-foreground backdrop-blur dark:bg-slate-950/95">
      <span className="whitespace-nowrap font-medium">{start}-{end} / {total}</span>
      <div className="flex items-center gap-1.5">
        <select aria-label="每页数量" value={pageSize} onChange={(event) => { onPageSizeChange(Number(event.target.value)); onPageChange(1); }} className="h-8 rounded-lg border bg-transparent px-2 text-xs">
          {[10, 20, 50].map((size) => <option key={size} value={size}>{size} 条/页</option>)}
        </select>
        <Button variant="outline" size="icon" aria-label="上一页" disabled={!hasPrev} onClick={() => onPageChange(Math.max(1, page - 1))}><ChevronLeft className="h-4 w-4" /></Button>
        <Badge variant="secondary" className="h-8 rounded-lg px-2.5">{page}</Badge>
        <Button variant="outline" size="icon" aria-label="下一页" disabled={!hasNext} onClick={() => onPageChange(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

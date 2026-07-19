"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Info, RefreshCw, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActionToastVariant = "success" | "error" | "info";

type ActionToastState = {
  message: string;
  variant: ActionToastVariant;
};

export function useActionToast() {
  const [toast, setToast] = useState<ActionToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, variant: ActionToastVariant = "success", duration = 2200) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, variant });
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setToast(null);
    }, duration);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return { toast, showToast, dismissToast };
}

const toastStyles: Record<ActionToastVariant, { icon: typeof Info; className: string; iconClassName: string }> = {
  success: { icon: CheckCircle2, className: "border-emerald-200 bg-white text-slate-800 dark:border-emerald-900 dark:bg-slate-950 dark:text-slate-100", iconClassName: "text-emerald-600 dark:text-emerald-400" },
  error: { icon: CircleAlert, className: "border-red-200 bg-white text-slate-800 dark:border-red-900 dark:bg-slate-950 dark:text-slate-100", iconClassName: "text-red-600 dark:text-red-400" },
  info: { icon: Info, className: "border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100", iconClassName: "text-brand-600 dark:text-brand-400" },
};

export function ActionToast({ toast, onDismiss }: { toast: ActionToastState | null; onDismiss: () => void }) {
  if (!toast) return null;
  const config = toastStyles[toast.variant];
  const Icon = config.icon;
  return (
    <div className="pointer-events-none fixed inset-x-3 top-20 z-[100] flex justify-center sm:inset-x-5 sm:justify-end">
      <div role={toast.variant === "error" ? "alert" : "status"} aria-live={toast.variant === "error" ? "assertive" : "polite"} className={cn("pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-lg border px-3.5 py-3 text-sm shadow-lg shadow-slate-950/10", config.className)}>
        <Icon className={cn("h-4 w-4 shrink-0", config.iconClassName)} />
        <span className="min-w-0 flex-1 leading-5">{toast.message}</span>
        <button type="button" onClick={onDismiss} aria-label="关闭提示" className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"><X className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  );
}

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

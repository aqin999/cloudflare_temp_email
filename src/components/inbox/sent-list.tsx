"use client";

import { useEffect, useMemo } from "react";
import { ArrowRight, BadgeCheck, FileText, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useMailboxStore } from "@/stores/mailbox-store";
import type { SentMail } from "@/types/mail";
import { formatDate } from "@/utils/format";
import { parseSentPayload } from "@/utils/sent-mail";

type SentListProps = {
  mails: SentMail[];
  selectedId?: number | null;
  loading?: boolean;
  onSelect: (mail: SentMail) => void;
  selectable?: boolean;
  selectedIds?: number[];
  onToggleSelected?: (id: number) => void;
  query?: string;
  onFilteredCountChange?: (count: number) => void;
  onFilteredSelectionChange?: (mail: SentMail | null) => void;
};

export function SentList({ mails, selectedId, loading, onSelect, selectable = false, selectedIds = [], onToggleSelected, query, onFilteredCountChange, onFilteredSelectionChange }: SentListProps) {
  const compact = useMailboxStore((state) => state.listDensity) === "compact";
  const filtered = useMemo(() => {
    const keyword = query?.trim().toLowerCase();
    if (!keyword) return mails;
    return mails.filter((mail) => {
      const item = parseSentPayload(mail);
      return [item.subject, item.from, item.fromName, item.to, item.toName, item.preview].join(" ").toLowerCase().includes(keyword);
    });
  }, [mails, query]);

  useEffect(() => {
    onFilteredCountChange?.(filtered.length);
  }, [filtered.length, onFilteredCountChange]);

  useEffect(() => {
    if (!query?.trim() || loading) return;
    if (!filtered.length) onFilteredSelectionChange?.(null);
    else if (!selectedId || !filtered.some((mail) => mail.id === selectedId)) onFilteredSelectionChange?.(filtered[0]);
  }, [filtered, loading, onFilteredSelectionChange, query, selectedId]);

  if (loading) {
    return (
      <div className="h-full space-y-3 overflow-hidden p-3">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className={cn(compact ? "h-16" : "h-28", "rounded-lg")} />
        ))}
      </div>
    );
  }

  if (!filtered.length) {
    return (
      <div className="grid h-full place-items-center p-8 text-center text-sm text-muted-foreground">
        <div>
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-900">
            <Send className="h-5 w-5" />
          </div>
          <div className="font-medium text-slate-700 dark:text-slate-200">{query ? "没有匹配的发件记录" : "暂无已发送邮件"}</div>
          <p className="mt-1 text-xs leading-5">{query ? "尝试调整搜索关键词。" : "新建邮件并发送成功后，会在这里显示记录。"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden bg-white dark:bg-slate-950">
      {filtered.map((mail) => {
        const item = parseSentPayload(mail);
        const recipient = item.toName ? `${item.toName} <${item.to}>` : item.to;
        const sender = item.fromName ? `${item.fromName} <${item.from}>` : item.from;
        const checked = selectedIds.includes(mail.id);

        return (
          <div
            key={mail.id}
            className={cn(
              "flex border-b border-slate-100 transition hover:bg-slate-50 dark:border-slate-900 dark:hover:bg-slate-900/60",
              checked && "bg-emerald-50/70 dark:bg-emerald-950/20",
              selectedId === mail.id && "bg-emerald-50/90 ring-1 ring-inset ring-emerald-100 dark:bg-emerald-950/30 dark:ring-emerald-900/50",
            )}
          >
            {selectable && (
              <label className={cn("flex shrink-0 items-start px-3", compact ? "py-2" : "py-3")} onClick={(event) => event.stopPropagation()}>
                <input
                  type="checkbox"
                  className="mt-3 h-4 w-4 accent-emerald-600"
                  checked={checked}
                  onChange={() => onToggleSelected?.(mail.id)}
                  aria-label={`选择发件 #${mail.id}`}
                />
              </label>
            )}
            <button
              onClick={() => onSelect(mail)}
              className={cn("flex min-w-0 flex-1 flex-col px-3 text-left transition", compact ? "gap-1.5 py-2" : "gap-2.5 py-3")}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-bold leading-5 text-slate-950 dark:text-slate-100">{item.subject || "无主题"}</div>
                  <div className="mt-1 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                    <span className="truncate">{sender}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                    <span className="truncate">{recipient}</span>
                  </div>
                </div>
                <time className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">{formatDate(mail.created_at)}</time>
              </div>

              {!compact && <p className="line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.preview || "无正文预览"}</p>}

              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <Badge variant="secondary" className="h-6 shrink-0 rounded-md px-2 font-mono text-[11px]">#{mail.id}</Badge>
                {item.isHtml ? (
                  <Badge variant="outline" className="h-6 shrink-0 rounded-md px-2 text-[11px]">HTML</Badge>
                ) : (
                  <Badge variant="outline" className="h-6 shrink-0 rounded-md px-2 text-[11px]"><FileText className="mr-1 h-3 w-3" />纯文本</Badge>
                )}
                <Badge variant="outline" className="h-6 min-w-0 max-w-full truncate rounded-md px-2 text-[11px]">
                  <BadgeCheck className="mr-1 h-3 w-3" />来源 {item.from}
                </Badge>
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}

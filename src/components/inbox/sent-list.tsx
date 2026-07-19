"use client";

import { useEffect, useMemo } from "react";
import { ArrowRight, FileText, MoreHorizontal, PenLine, RefreshCw, SearchX, Send } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MailboxEmptyState } from "@/components/inbox/mailbox-empty-state";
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
  onRefresh?: () => void | Promise<void>;
  onCompose?: () => void;
  onClearQuery?: () => void;
  refreshing?: boolean;
};

const groupOrder = ["今天", "昨天", "更早"] as const;

function getDateGroup(value?: string): typeof groupOrder[number] {
  if (!value) return "更早";
  const date = new Date(value.includes("T") ? value : `${value} UTC`);
  if (Number.isNaN(date.getTime())) return "更早";
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startMail = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startToday - startMail) / 86_400_000);
  if (days <= 0) return "今天";
  if (days === 1) return "昨天";
  return "更早";
}

function downloadSent(mail: SentMail) {
  const parsed = parseSentPayload(mail);
  const source = mail.raw || String(parsed.content || "");
  const url = URL.createObjectURL(new Blob([source], { type: "message/rfc822;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${parsed.subject || `sent-${mail.id}`}.eml`.replace(/[\\/:*?"<>|]/g, "_");
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SentList({ mails, selectedId, loading, onSelect, selectable = false, selectedIds = [], onToggleSelected, query, onFilteredCountChange, onFilteredSelectionChange, onRefresh, onCompose, onClearQuery, refreshing = false }: SentListProps) {
  const compact = useMailboxStore((state) => state.listDensity) === "compact";
  const filtered = useMemo(() => {
    const keyword = query?.trim().toLowerCase();
    if (!keyword) return mails;
    return mails.filter((mail) => {
      const item = parseSentPayload(mail);
      return [item.subject, item.from, item.fromName, item.to, item.toName, item.preview].join(" ").toLowerCase().includes(keyword);
    });
  }, [mails, query]);
  const grouped = useMemo(() => groupOrder
    .map((label) => ({ label, mails: filtered.filter((mail) => getDateGroup(mail.created_at) === label) }))
    .filter((group) => group.mails.length > 0), [filtered]);

  useEffect(() => {
    onFilteredCountChange?.(filtered.length);
  }, [filtered.length, onFilteredCountChange]);

  useEffect(() => {
    if (!query?.trim() || loading) return;
    if (!filtered.length) onFilteredSelectionChange?.(null);
    else if (!selectedId || !filtered.some((mail) => mail.id === selectedId)) onFilteredSelectionChange?.(filtered[0]);
  }, [filtered, loading, onFilteredSelectionChange, query, selectedId]);

  if (loading) {
    return <div className="h-full overflow-hidden bg-white dark:bg-slate-950">{Array.from({ length: 10 }).map((_, index) => <Skeleton key={index} className={cn("mx-4 my-2 rounded-md", compact ? "h-10" : "h-14")} />)}</div>;
  }

  if (!filtered.length) {
    const hasQuery = Boolean(query?.trim());
    return (
      <MailboxEmptyState
        icon={hasQuery ? SearchX : Send}
        title={hasQuery ? "没有匹配的发件记录" : "还没有发送记录"}
        description={hasQuery ? "没有找到符合当前关键词的发件记录，可以清除搜索后查看全部内容。" : "写一封新邮件，发送成功后会在这里保留记录。"}
      >
        {hasQuery && onClearQuery && <Button variant="outline" onClick={onClearQuery}><SearchX className="h-4 w-4" />清除搜索</Button>}
        {!hasQuery && onCompose && <Button onClick={onCompose}><PenLine className="h-4 w-4" />写第一封邮件</Button>}
        {onRefresh && <Button variant="outline" disabled={refreshing} onClick={() => void onRefresh()}><RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />{refreshing ? "刷新中" : "刷新发件箱"}</Button>}
      </MailboxEmptyState>
    );
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden bg-white dark:bg-slate-950" role="list" aria-label="发件列表">
      {grouped.map((group) => (
        <section key={group.label} aria-labelledby={`sent-group-${group.label}`}>
          <div id={`sent-group-${group.label}`} className="sticky top-0 z-10 flex h-8 items-center border-b border-slate-200 bg-[#f8fafc]/95 px-3 text-xs font-semibold text-slate-600 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 dark:text-slate-300">
            {group.label}<span className="ml-1 font-normal text-slate-400">（{group.mails.length} 封）</span>
          </div>
          {group.mails.map((mail) => {
            const item = parseSentPayload(mail);
            const recipient = item.toName ? `${item.toName} <${item.to}>` : item.to;
            const checked = selectedIds.includes(mail.id);
            const selected = selectedId === mail.id;
            return (
              <div key={mail.id} role="listitem" className={cn("@container grid grid-cols-[36px_28px_minmax(0,1fr)_36px] items-stretch border-b border-slate-200/80 transition-colors dark:border-slate-800", compact ? "min-h-10" : "min-h-14", "hover:bg-slate-50 dark:hover:bg-slate-900/60", (checked || selected) && "bg-brand-50/70 dark:bg-brand-950/25")}>
                <label className="grid place-items-center" onClick={(event) => event.stopPropagation()}>
                  {selectable && <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={checked} onChange={() => onToggleSelected?.(mail.id)} aria-label={`选择发件 ${item.subject || mail.id}`} />}
                </label>
                <span className="grid place-items-center text-brand-600" aria-label="已发送"><ArrowRight className="h-3.5 w-3.5" /></span>
                <button type="button" onClick={() => onSelect(mail)} className="grid min-w-0 grid-cols-[minmax(0,1fr)_96px] items-center gap-x-3 px-2 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 @xl:grid-cols-[minmax(140px,220px)_minmax(0,1fr)_64px_96px] @xl:gap-x-4 @xl:py-0">
                  <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{recipient || "未知收件人"}</span>
                  <span className="col-span-2 min-w-0 truncate text-sm @xl:col-span-1"><span className="font-medium text-slate-900 dark:text-slate-100">{item.subject || "无主题"}</span>{!compact && <span className="ml-2 text-slate-400 dark:text-slate-500">— {item.preview || "无正文预览"}</span>}</span>
                  <span className="hidden items-center justify-center gap-1 text-xs text-slate-400 @xl:flex">{item.isHtml ? "HTML" : <><FileText className="h-3.5 w-3.5" />文本</>}</span>
                  <time className="col-start-2 row-start-1 whitespace-nowrap text-right text-xs text-slate-500 dark:text-slate-400 @xl:col-auto @xl:row-auto">{formatDate(mail.created_at)}</time>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><button type="button" className="grid place-items-center text-slate-400 transition hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:hover:text-slate-200" aria-label={`发件 ${item.subject || mail.id} 的更多操作`}><MoreHorizontal className="h-4 w-4" /></button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => downloadSent(mail)}>下载 EML</DropdownMenuItem></DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

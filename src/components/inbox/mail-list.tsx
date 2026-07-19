"use client";

import { useEffect, useMemo } from "react";
import { MailOpen, MailPlus, MoreHorizontal, Paperclip, RefreshCw, SearchX } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MailboxEmptyState } from "@/components/inbox/mailbox-empty-state";
import { cn } from "@/lib/utils";
import type { RawMail } from "@/types/mail";
import { extractAddress, extractName, formatDate } from "@/utils/format";
import { isMailRead, useMailboxStore } from "@/stores/mailbox-store";

type MailListProps = {
  mails: RawMail[];
  selectedId?: number | null;
  loading?: boolean;
  query?: string;
  onSelect: (mail: RawMail) => void;
  footer?: React.ReactNode;
  selectable?: boolean;
  selectedIds?: number[];
  onToggleSelected?: (id: number) => void;
  onFilteredCountChange?: (count: number) => void;
  onFilteredSelectionChange?: (mail: RawMail | null) => void;
  onRefresh?: () => void | Promise<void>;
  onManageAddress?: () => void;
  onClearQuery?: () => void;
  refreshing?: boolean;
};

const groupOrder = ["今天", "昨天", "更早"] as const;

function parseDate(value?: string) {
  if (!value) return null;
  const date = new Date(value.includes("T") ? value : `${value} UTC`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getDateGroup(value?: string): typeof groupOrder[number] {
  const date = parseDate(value);
  if (!date) return "更早";
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startMail = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startToday - startMail) / 86_400_000);
  if (days <= 0) return "今天";
  if (days === 1) return "昨天";
  return "更早";
}

function downloadMail(mail: RawMail) {
  const source = mail.raw || mail.message || mail.text || "";
  const url = URL.createObjectURL(new Blob([source], { type: "message/rfc822;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${mail.subject || `mail-${mail.id}`}.eml`.replace(/[\\/:*?"<>|]/g, "_");
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MailList({ mails, selectedId, loading, query, onSelect, footer, selectable = false, selectedIds = [], onToggleSelected, onFilteredCountChange, onFilteredSelectionChange, onRefresh, onManageAddress, onClearQuery, refreshing = false }: MailListProps) {
  const readMailIds = useMailboxStore((state) => state.readMailIds);
  const unreadMailIds = useMailboxStore((state) => state.unreadMailIds);
  const readThroughMailId = useMailboxStore((state) => state.readThroughMailId);
  const compact = useMailboxStore((state) => state.listDensity) === "compact";
  const markMailRead = useMailboxStore((state) => state.markMailRead);
  const markMailUnread = useMailboxStore((state) => state.markMailUnread);

  const filtered = useMemo(() => {
    const keyword = query?.trim().toLowerCase();
    if (!keyword) return mails;
    return mails.filter((mail) => [mail.subject, mail.source, mail.address, mail.text].join(" ").toLowerCase().includes(keyword));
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
        icon={hasQuery ? SearchX : MailOpen}
        title={hasQuery ? "没有匹配的邮件" : "收件箱还是空的"}
        description={hasQuery ? "没有找到符合当前关键词的邮件，可以清除搜索后查看全部内容。" : "如果正在等待验证码或通知，可以刷新收件箱；也可以切换或恢复其他邮箱地址。"}
      >
        {hasQuery && onClearQuery && <Button variant="outline" onClick={onClearQuery}><SearchX className="h-4 w-4" />清除搜索</Button>}
        {onRefresh && <Button disabled={refreshing} onClick={() => void onRefresh()}><RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />{refreshing ? "刷新中" : "刷新收件箱"}</Button>}
        {!hasQuery && onManageAddress && <Button variant="outline" onClick={onManageAddress}><MailPlus className="h-4 w-4" />创建/恢复邮箱</Button>}
      </MailboxEmptyState>
    );
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden scroll-smooth bg-white dark:bg-slate-950" role="list" aria-label="邮件列表">
      {grouped.map((group) => (
        <section key={group.label} aria-labelledby={`mail-group-${group.label}`}>
          <div id={`mail-group-${group.label}`} className="sticky top-0 z-10 flex h-8 items-center border-b border-slate-200 bg-[#f8fafc]/95 px-3 text-xs font-semibold text-slate-600 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 dark:text-slate-300">
            {group.label}<span className="ml-1 font-normal text-slate-400">（{group.mails.length} 封）</span>
          </div>
          {group.mails.map((mail) => {
            const selected = selectedId === mail.id;
            const checked = selectedIds.includes(mail.id);
            const senderName = extractName(mail.source);
            const senderAddress = extractAddress(mail.source) || senderName;
            const read = isMailRead({ readMailIds, unreadMailIds, readThroughMailId }, mail.id);

            return (
              <div
                key={mail.id}
                role="listitem"
                className={cn(
                  "@container grid grid-cols-[36px_28px_minmax(0,1fr)_36px] items-stretch border-b border-slate-200/80 transition-colors dark:border-slate-800",
                  compact ? "min-h-10" : "min-h-14",
                  "hover:bg-slate-50 dark:hover:bg-slate-900/60",
                  (checked || selected) && "bg-brand-50/70 dark:bg-brand-950/25",
                )}
              >
                <label className="grid place-items-center" onClick={(event) => event.stopPropagation()}>
                  {selectable && <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={checked} onChange={() => onToggleSelected?.(mail.id)} aria-label={`选择邮件 ${mail.subject || mail.id}`} />}
                </label>
                <button type="button" onClick={() => read ? markMailUnread(mail.id) : markMailRead(mail.id)} className="grid place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500" aria-label={read ? "标为未读" : "标为已读"}>
                  <span className={cn("h-2.5 w-2.5 rounded-full border", read ? "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-950" : "border-brand-500 bg-brand-500")} />
                </button>
                <button
                  type="button"
                  onClick={() => { markMailRead(mail.id); onSelect(mail); }}
                  className="grid min-w-0 grid-cols-[minmax(0,1fr)_96px] items-center gap-x-3 px-2 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 @xl:grid-cols-[minmax(120px,200px)_minmax(0,1fr)_28px_96px] @xl:gap-x-4 @xl:py-0"
                >
                  <span title={senderName !== senderAddress ? `${senderName} · ${senderAddress}` : senderAddress} className={cn("truncate text-sm text-slate-800 dark:text-slate-200", !read && "font-semibold text-slate-950 dark:text-white")}>{senderAddress}</span>
                  <span className="col-span-2 min-w-0 truncate text-sm @xl:col-span-1">
                    <span className={cn("text-slate-800 dark:text-slate-100", !read && "font-semibold text-slate-950 dark:text-white")}>{mail.subject || "无主题"}</span>
                    {!compact && mail.text && <span className="ml-2 text-slate-400 dark:text-slate-500">— {mail.text}</span>}
                  </span>
                  <span className="hidden justify-center text-slate-400 @xl:flex">{!!mail.attachments?.length && <Paperclip className="h-4 w-4" />}</span>
                  <time className="col-start-2 row-start-1 whitespace-nowrap text-right text-xs text-slate-500 dark:text-slate-400 @xl:col-auto @xl:row-auto">{formatDate(mail.created_at)}</time>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="grid place-items-center text-slate-400 transition hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:hover:text-slate-200" aria-label={`邮件 ${mail.subject || mail.id} 的更多操作`}><MoreHorizontal className="h-4 w-4" /></button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => read ? markMailUnread(mail.id) : markMailRead(mail.id)}><MailOpen className="h-4 w-4" />{read ? "标为未读" : "标为已读"}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => downloadMail(mail)}>下载 EML</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </section>
      ))}
      {footer}
    </div>
  );
}

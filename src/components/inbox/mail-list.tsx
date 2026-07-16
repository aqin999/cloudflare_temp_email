"use client";

import { useEffect, useMemo } from "react";
import { MailOpen, Paperclip } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { RawMail } from "@/types/mail";
import { extractName, formatDate, getInitial } from "@/utils/format";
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
};

export function MailList({ mails, selectedId, loading, query, onSelect, footer, selectable = false, selectedIds = [], onToggleSelected, onFilteredCountChange, onFilteredSelectionChange }: MailListProps) {
  const readMailIds = useMailboxStore((state) => state.readMailIds);
  const unreadMailIds = useMailboxStore((state) => state.unreadMailIds);
  const readThroughMailId = useMailboxStore((state) => state.readThroughMailId);
  const listDensity = useMailboxStore((state) => state.listDensity);
  const compact = listDensity === "compact";
  const markMailRead = useMailboxStore((state) => state.markMailRead);
  const markMailUnread = useMailboxStore((state) => state.markMailUnread);

  const filtered = useMemo(() => {
    const keyword = query?.trim().toLowerCase();
    if (!keyword) return mails;
    return mails.filter((mail) => [mail.subject, mail.source, mail.address, mail.text].join(" ").toLowerCase().includes(keyword));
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
          <Skeleton key={index} className={cn(compact ? "h-16" : "h-24", "rounded-2xl")} />
        ))}
      </div>
    );
  }

  if (!filtered.length) {
    return (
      <div className="grid h-full place-items-center p-8 text-center text-sm text-muted-foreground">
        <div>
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-900">
            <MailOpen className="h-5 w-5" />
          </div>
          <div className="font-medium text-slate-700 dark:text-slate-200">{query ? "没有匹配的邮件" : "暂无邮件"}</div>
          <p className="mt-1 text-xs leading-5">{query ? "尝试缩短关键词，或搜索发件人和收件地址。" : "当前邮箱还没有收到邮件，可以稍后刷新重试。"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden scroll-smooth bg-white dark:bg-slate-950">
      {filtered.map((mail) => {
        const selected = selectedId === mail.id;
        const checked = selectedIds.includes(mail.id);
        const sender = extractName(mail.source);
        const read = isMailRead({ readMailIds, unreadMailIds, readThroughMailId }, mail.id);

        return (
          <div
            key={mail.id}
            className={cn(
              "flex border-b border-slate-100 transition hover:bg-slate-50 dark:border-slate-900 dark:hover:bg-slate-900/60",
              checked && "bg-emerald-50/70 dark:bg-emerald-950/20",
              selected && "bg-emerald-50/90 ring-1 ring-inset ring-emerald-100 dark:bg-emerald-950/30 dark:ring-emerald-900/50",
            )}
          >
            {selectable && (
              <label className={cn("flex shrink-0 items-start px-3", compact ? "py-2" : "py-3")} onClick={(event) => event.stopPropagation()}>
                <input
                  type="checkbox"
                  className="mt-3 h-4 w-4 accent-emerald-600"
                  checked={checked}
                  onChange={() => onToggleSelected?.(mail.id)}
                  aria-label={`选择邮件 #${mail.id}`}
                />
              </label>
            )}
            <button
              onClick={() => {
                markMailRead(mail.id);
                onSelect(mail);
              }}
              className={cn("group flex min-w-0 flex-1 gap-3 px-3 text-left transition", compact ? "py-2" : "py-3", !read && "bg-white dark:bg-slate-950")}
            >
              <div className="relative shrink-0">
                <Avatar className={cn("mt-0.5", compact ? "h-8 w-8" : "h-10 w-10")}>
                  <AvatarFallback className={cn("bg-emerald-100 text-sm font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", !read && "bg-emerald-500 text-white dark:bg-emerald-500 dark:text-white")}>
                    {getInitial(sender)}
                  </AvatarFallback>
                </Avatar>
                {!read && <span className="absolute -left-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-950" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className={cn("truncate text-[13px] leading-5 text-slate-950 dark:text-slate-100", read ? "font-semibold" : "font-bold")}>{mail.subject || "无主题"}</div>
                    <div className={cn("mt-0.5 truncate text-xs text-muted-foreground", !read && "font-semibold text-slate-700 dark:text-slate-300")}>{sender}</div>
                  </div>
                  <time className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">{formatDate(mail.created_at)}</time>
                </div>
                {!compact && <p className={cn("mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400", !read && "text-slate-700 dark:text-slate-300")}>{mail.text}</p>}
                <div className={cn("flex min-w-0 items-center gap-1.5", compact ? "mt-1" : "mt-2")}>
                  <Badge variant={read ? "secondary" : "default"} className="h-6 shrink-0 rounded-full px-2 font-mono text-[11px]">#{mail.id}</Badge>
                  {!read && <Badge variant="outline" className="h-6 shrink-0 rounded-full px-2 text-[11px]">未读</Badge>}
                  {mail.address && <Badge variant="outline" className="h-6 min-w-0 max-w-[180px] truncate rounded-full px-2 text-[11px]">收件 {mail.address}</Badge>}
                  {!!mail.attachments?.length && <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (read) markMailUnread(mail.id);
                      else markMailRead(mail.id);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.stopPropagation();
                        if (read) markMailUnread(mail.id);
                        else markMailRead(mail.id);
                      }
                    }}
                    className="ml-auto hidden shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-slate-100 group-hover:inline-flex dark:hover:bg-slate-900"
                  >
                    <MailOpen className="h-3 w-3" />{read ? "未读" : "已读"}
                  </span>
                </div>
              </div>
            </button>
          </div>
        );
      })}
      {footer}
    </div>
  );
}

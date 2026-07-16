"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, Clock3, Database, Inbox, MailCheck, Send, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAdminMails, fetchAdminSendbox, fetchAdminStatistics } from "@/lib/api/admin";
import { cn } from "@/lib/utils";
import { formatDate } from "@/utils/format";
import { summarizeMail } from "@/utils/mail-summary";
import { parseSentPayload } from "@/utils/sent-mail";

const statItems = [
  { key: "addressCount", label: "邮箱地址", description: "当前地址总量", icon: Database },
  { key: "mailCount", label: "累计收件", description: "全站收件记录", icon: Inbox },
  { key: "sendMailCount", label: "累计发件", description: "全站发件记录", icon: Send },
  { key: "userCount", label: "普通用户", description: "已创建的用户账号", icon: Users },
  { key: "activeAddressCount7days", label: "7 天活跃地址", description: "近一周有活动的地址", icon: Activity },
  { key: "activeAddressCount30days", label: "30 天活跃地址", description: "近一个月有活动的地址", icon: Clock3 },
] as const;

const quickActions = [
  { label: "管理邮箱地址", href: "/admin/address" },
  { label: "查看所有邮件", href: "/admin/mails" },
  { label: "打开高级功能", href: "/admin/advanced" },
] as const;

export function Dashboard() {
  const stats = useQuery({ queryKey: ["admin", "statistics"], queryFn: fetchAdminStatistics, retry: false });
  const recentInbox = useQuery({
    queryKey: ["admin", "dashboard", "recent-inbox"],
    queryFn: async () => {
      const data = await fetchAdminMails(5, 0, "");
      return (data.results || []).map(summarizeMail);
    },
    retry: false,
  });
  const recentSent = useQuery({ queryKey: ["admin", "dashboard", "recent-sent"], queryFn: () => fetchAdminSendbox(5, 0, ""), retry: false });

  const totalMessages = Number(stats.data?.mailCount || 0) + Number(stats.data?.sendMailCount || 0);
  const activeRate = stats.data?.addressCount
    ? Math.round((Number(stats.data.activeAddressCount30days || 0) / Number(stats.data.addressCount)) * 100)
    : 0;
  const status = stats.isError
    ? { label: "连接异常", dot: "bg-red-500", text: "text-red-700 dark:text-red-300" }
    : stats.isFetching
      ? { label: "正在同步", dot: "animate-pulse bg-amber-500", text: "text-amber-700 dark:text-amber-300" }
      : { label: "运行正常", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300" };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="overflow-hidden rounded-xl border bg-white dark:bg-slate-950" aria-labelledby="admin-overview-title">
          <header className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 id="admin-overview-title" className="font-semibold text-slate-950 dark:text-slate-50">运行概况</h3>
              <p className="mt-1 text-sm text-muted-foreground">当前 Worker 的地址、邮件和用户统计。</p>
            </div>
            <div className={cn("inline-flex items-center gap-2 text-xs font-medium", status.text)} role="status" aria-live="polite">
              <span className={cn("h-2 w-2 rounded-full", status.dot)} />
              {status.label}
            </div>
          </header>
          {stats.error && <div className="border-t p-4"><ErrorState title="统计数据读取失败" message={stats.error.message} /></div>}
          <dl className="grid gap-px border-t bg-slate-200 sm:grid-cols-2 xl:grid-cols-3 dark:bg-slate-800">
            {statItems.map((item) => {
              const Icon = item.icon;
              const value = stats.data?.[item.key];
              return (
                <div key={item.key} className="min-w-0 bg-white p-4 dark:bg-slate-950 sm:p-5">
                  <dt className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                    <Icon className="h-4 w-4 text-slate-400" />
                    {item.label}
                  </dt>
                  <dd className="mt-3">
                    {stats.isLoading ? <Skeleton className="h-8 w-20" /> : <data value={Number(value || 0)} className="text-2xl font-bold tabular-nums text-slate-950 dark:text-white">{Number(value || 0).toLocaleString("zh-CN")}</data>}
                  </dd>
                  <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                </div>
              );
            })}
          </dl>
          <footer className="flex flex-wrap gap-x-6 gap-y-2 border-t bg-slate-50 px-5 py-3 text-xs text-muted-foreground dark:bg-slate-900/40">
            <span>累计邮件 <strong className="font-semibold text-slate-700 dark:text-slate-200">{totalMessages.toLocaleString("zh-CN")}</strong> 封</span>
            <span>30 天地址活跃率 <strong className="font-semibold text-slate-700 dark:text-slate-200">{activeRate}%</strong></span>
          </footer>
        </section>

        <aside className="h-fit rounded-xl border bg-white p-4 dark:bg-slate-950" aria-labelledby="admin-quick-actions-title">
          <h3 id="admin-quick-actions-title" className="font-semibold text-slate-950 dark:text-slate-50">快捷操作</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">进入常用的后台管理页面。</p>
          <div className="mt-4 divide-y border-y">
            {quickActions.map((item) => (
              <Button key={item.href} variant="ghost" className="h-11 w-full justify-between rounded-none px-1" asChild>
                <Link href={item.href}>{item.label}<ArrowRight className="h-4 w-4 text-slate-400" /></Link>
              </Button>
            ))}
          </div>
        </aside>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <RecentMailPanel
          title="最近收件"
          description="最新 5 封全站收件"
          href="/admin/mails"
          loading={recentInbox.isLoading}
          error={recentInbox.error?.message}
          items={(recentInbox.data || []).map((mail) => ({ id: mail.id, subject: mail.subject || "无主题", meta: `${mail.source || "未知来源"} · ${mail.address || "未知地址"}`, time: mail.created_at }))}
          empty="暂无最近收件"
        />
        <RecentMailPanel
          title="最近发件"
          description="最新 5 封全站发件"
          href="/admin/sendbox"
          loading={recentSent.isLoading}
          error={recentSent.error?.message}
          items={(recentSent.data?.results || []).map((mail) => {
            const item = parseSentPayload(mail);
            return { id: mail.id, subject: item.subject || "无主题", meta: `${item.from || "未知发件人"} → ${item.to || "未知收件人"}`, time: mail.created_at };
          })}
          empty="暂无最近发件"
        />
      </div>
    </div>
  );
}

function RecentMailPanel({ title, description, href, items, loading, error, empty }: { title: string; description: string; href: string; items: Array<{ id: number; subject: string; meta: string; time?: string }>; loading?: boolean; error?: string; empty: string }) {
  return (
    <section className="overflow-hidden rounded-xl border bg-white dark:bg-slate-950">
      <header className="flex items-start justify-between gap-3 border-b px-5 py-4">
        <div>
          <h3 className="flex items-center gap-2 font-semibold text-slate-950 dark:text-slate-50"><MailCheck className="h-4 w-4 text-emerald-600" />{title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        <Button variant="ghost" size="sm" asChild><Link href={href}>查看全部<ArrowRight className="h-4 w-4" /></Link></Button>
      </header>
      <div className="min-h-64">
        {loading && <RecentMailSkeleton />}
        {error && <div className="p-4"><ErrorState title={`${title}读取失败`} message={error} /></div>}
        {!loading && !error && items.length > 0 && (
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{item.subject}</div>
                  <div className="mt-1 truncate text-xs text-muted-foreground">{item.meta}</div>
                </div>
                <time className="shrink-0 whitespace-nowrap text-xs text-muted-foreground" dateTime={item.time}>{formatDate(item.time)}</time>
              </li>
            ))}
          </ul>
        )}
        {!loading && !error && items.length === 0 && <div className="grid min-h-64 place-items-center px-5 text-sm text-muted-foreground">{empty}</div>}
      </div>
    </section>
  );
}

function RecentMailSkeleton() {
  return <div className="space-y-4 p-5">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-4/5" /></div>)}</div>;
}

function ErrorState({ title, message }: { title: string; message: string }) {
  return <Alert variant="destructive"><AlertTitle>{title}</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>;
}

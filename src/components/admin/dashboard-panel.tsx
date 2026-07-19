"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, Clock3, Database, Inbox, MailCheck, MailPlus, Send, Users, Webhook } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAdminMails, fetchAdminSendbox, fetchAdminStatistics } from "@/lib/api/admin";
import { cn } from "@/lib/utils";
import { formatDate } from "@/utils/format";
import { summarizeMail } from "@/utils/mail-summary";
import { parseSentPayload } from "@/utils/sent-mail";

const primaryStats = [
  { key: "addressCount", label: "邮箱地址", description: "当前地址总量", icon: Database },
  { key: "mailCount", label: "累计收件", description: "全站收件记录", icon: Inbox },
  { key: "sendMailCount", label: "累计发件", description: "全站发件记录", icon: Send },
  { key: "userCount", label: "普通用户", description: "已创建的用户账号", icon: Users },
] as const;

const quickActions = [
  { label: "管理邮箱地址", description: "查询地址与凭据", href: "/admin/address", icon: Database },
  { label: "创建邮箱", description: "生成新的邮箱地址", href: "/admin/new_address", icon: MailPlus },
  { label: "查看所有邮件", description: "筛选全站收件", href: "/admin/mails", icon: Inbox },
  { label: "打开高级功能", description: "维护系统配置", href: "/admin/advanced", icon: Webhook },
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
  const activityStats = [
    { label: "累计邮件", value: totalMessages, suffix: "封", icon: MailCheck },
    { label: "7 天活跃地址", value: Number(stats.data?.activeAddressCount7days || 0), suffix: "个", icon: Activity },
    { label: "30 天活跃地址", value: Number(stats.data?.activeAddressCount30days || 0), suffix: "个", icon: Clock3 },
    { label: "30 天地址活跃率", value: activeRate, suffix: "%", icon: Activity },
  ];
  const status = stats.isError
    ? { label: "连接异常", dot: "bg-red-500", text: "text-red-700 dark:text-red-300" }
    : stats.isFetching
      ? { label: "正在同步", dot: "animate-pulse bg-amber-500", text: "text-amber-700 dark:text-amber-300" }
      : { label: "运行正常", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300" };

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" aria-labelledby="admin-overview-title">
        <header className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 id="admin-overview-title" className="text-sm font-semibold text-slate-950 dark:text-slate-50">运行总览</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Worker 当前的地址、邮件与用户规模</p>
          </div>
          <div className={cn("inline-flex items-center gap-2 text-xs font-medium", status.text)} role="status" aria-live="polite">
            <span className={cn("size-2 rounded-full", status.dot)} />
            {status.label}
          </div>
        </header>
        {stats.error && <div className="border-t p-4"><ErrorState title="统计数据读取失败" message={stats.error.message} /></div>}
        <dl className="grid grid-cols-2 gap-px border-t bg-slate-200 xl:grid-cols-4 dark:bg-slate-800">
          {primaryStats.map((item) => {
            const Icon = item.icon;
            const value = stats.data?.[item.key];
            return (
              <div key={item.key} className="min-w-0 bg-white px-4 py-4 dark:bg-slate-950 sm:px-5">
                <dt className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="grid size-7 place-items-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-950/35 dark:text-brand-300"><Icon className="size-3.5" /></span>
                  {item.label}
                </dt>
                <dd className="mt-2.5">
                  {stats.isLoading ? <Skeleton className="h-8 w-24" /> : <data value={Number(value || 0)} className="text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">{Number(value || 0).toLocaleString("zh-CN")}</data>}
                </dd>
                <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
              </div>
            );
          })}
        </dl>
        <dl className="grid grid-cols-2 gap-px border-t bg-slate-200 xl:grid-cols-4 dark:bg-slate-800">
          {activityStats.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex min-w-0 items-center gap-3 bg-slate-50/80 px-4 py-3 dark:bg-slate-900/35 sm:px-5">
                <Icon className="size-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <dt className="truncate text-[11px] font-medium text-muted-foreground">{item.label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {stats.isLoading ? <Skeleton className="h-4 w-16" /> : <>{item.value.toLocaleString("zh-CN")}<span className="ml-1 text-xs font-normal text-muted-foreground">{item.suffix}</span></>}
                  </dd>
                </div>
              </div>
            );
          })}
        </dl>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" aria-labelledby="admin-quick-actions-title">
        <header className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
          <div>
            <h2 id="admin-quick-actions-title" className="text-sm font-semibold text-slate-950 dark:text-slate-50">快捷入口</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">直接进入常用管理任务</p>
          </div>
          <span className="hidden text-xs text-muted-foreground sm:inline">{quickActions.length} 项常用操作</span>
        </header>
        <nav aria-label="后台快捷入口" className="grid border-t md:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((item, index) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className={cn("group flex min-h-16 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:hover:bg-slate-900/50 sm:px-5", index > 0 && "border-t", index % 2 === 1 && "md:border-l", index < 2 && "md:border-t-0", index > 1 && "xl:border-t-0", index > 0 && "xl:border-l")}>
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-500 transition-colors group-hover:bg-brand-50 group-hover:text-brand-700 dark:bg-slate-900 dark:text-slate-400 dark:group-hover:bg-brand-950/35 dark:group-hover:text-brand-300"><Icon className="size-4" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{item.label}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.description}</span></span>
                <ArrowRight className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
              </Link>
            );
          })}
        </nav>
      </section>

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
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-950 dark:text-slate-50"><MailCheck className="size-4 text-brand-600" />{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
        <Button variant="ghost" size="sm" asChild><Link href={href}>查看全部<ArrowRight className="h-4 w-4" /></Link></Button>
      </header>
      <div className="min-h-60">
        {loading && <RecentMailSkeleton />}
        {error && <div className="p-4"><ErrorState title={`${title}读取失败`} message={error} /></div>}
        {!loading && !error && items.length > 0 && (
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-2.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-900/40 sm:px-5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{item.subject}</div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">{item.meta}</div>
                </div>
                <time className="shrink-0 whitespace-nowrap text-xs text-muted-foreground" dateTime={item.time}>{formatDate(item.time)}</time>
              </li>
            ))}
          </ul>
        )}
        {!loading && !error && items.length === 0 && <div className="grid min-h-60 place-items-center px-5 text-sm text-muted-foreground">{empty}</div>}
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

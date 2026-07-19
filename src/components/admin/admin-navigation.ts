import { BarChart3, CircleAlert, Database, Inbox, MailPlus, Send, Settings, Webhook } from "lucide-react";
import type { AdminTab, AdminTabItem, AdminTabMeta } from "./admin-types";

export const adminTabRouteMap: Record<AdminTab, string> = {
  dashboard: "/admin",
  addresses: "/admin/address",
  create: "/admin/new_address",
  mails: "/admin/mails",
  unknown: "/admin/mails_unknow",
  sendbox: "/admin/sendbox",
  worker: "/admin/worker",
  advanced: "/admin/advanced",
};

export const adminRouteTabMap = Object.fromEntries(Object.entries(adminTabRouteMap).map(([tab, path]) => [path, tab])) as Record<string, AdminTab>;

export const adminTabs: AdminTabItem[] = [
  { key: "dashboard", label: "概览", icon: BarChart3 },
  { key: "addresses", label: "邮箱地址", icon: Database },
  { key: "create", label: "创建邮箱", icon: MailPlus },
  { key: "mails", label: "所有邮件", icon: Inbox },
  { key: "unknown", label: "未知邮件", icon: CircleAlert },
  { key: "sendbox", label: "发件箱", icon: Send },
  { key: "worker", label: "Worker 配置", icon: Settings },
  { key: "advanced", label: "高级功能", icon: Webhook },
];

export const adminTabMeta: Record<AdminTab, AdminTabMeta> = {
  dashboard: { group: "总览", description: "查看后端真实统计、最近邮件和常用管理入口。" },
  addresses: { group: "邮箱管理", description: "查询、查看凭据、清空记录和删除邮箱地址。" },
  create: { group: "邮箱管理", description: "由管理员直接创建新的邮箱地址。" },
  mails: { group: "邮件管理", description: "查看、筛选和删除全站收件。" },
  unknown: { group: "邮件管理", description: "查看未匹配到已知地址的邮件。" },
  sendbox: { group: "邮件管理", description: "查看和管理全站发件记录。" },
  worker: { group: "系统配置", description: "查看 Worker 暴露的只读配置。" },
  advanced: { group: "系统配置", description: "维护账户、Webhook、用户、OAuth2、风控和数据库等高级功能。" },
};

export function normalizeAdminPath(pathname: string | null) {
  return !pathname || pathname === "/" ? "/" : pathname.replace(/\/+$/, "") || "/";
}

export function getAdminTabFromPath(pathname: string | null): AdminTab {
  return adminRouteTabMap[normalizeAdminPath(pathname)] || "dashboard";
}

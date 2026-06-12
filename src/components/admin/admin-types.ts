import type { LucideIcon } from "lucide-react";

export type AdminTab = "dashboard" | "addresses" | "create" | "mails" | "unknown" | "sendbox" | "worker" | "advanced";
export type ComposeDraft = { to: string; subject: string; content: string; isHtml?: boolean };
export type AdminTabItem = { key: AdminTab; label: string; icon: LucideIcon };
export type AdminTabMeta = { group: string; description: string };

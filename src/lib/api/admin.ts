import { apiFetch } from "./client";

const pathId = (value: number | string) => encodeURIComponent(String(value));
import type { AdminAddressListResponse, AdminMailListResponse, AdminNewAddressPayload, AdminNewAddressResponse, AdminSendboxResponse, AdminStatistics, AdminUser } from "@/types/admin";

const withParams = (path: string, params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
};

export const fetchWorkerConfig = () => apiFetch<Record<string, unknown>>("/admin/worker/configs");
export const fetchAdminStatistics = () => apiFetch<AdminStatistics>("/admin/statistics");
export const fetchAdminAddresses = (limit = 20, offset = 0, query = "", sortBy = "", sortOrder = "") => apiFetch<AdminAddressListResponse>(withParams("/admin/address", { limit, offset, query, sort_by: sortBy, sort_order: sortOrder }));
export const createAdminAddress = (payload: AdminNewAddressPayload) => apiFetch<AdminNewAddressResponse>("/admin/new_address", { method: "POST", body: payload });
export const deleteAdminAddress = (id: number | string) => apiFetch<{ success: boolean }>(`/admin/delete_address/${pathId(id)}`, { method: "DELETE" });
export const clearAdminAddressInbox = (id: number | string) => apiFetch<{ success: boolean }>(`/admin/clear_inbox/${pathId(id)}`, { method: "DELETE" });
export const clearAdminAddressSent = (id: number | string) => apiFetch<{ success: boolean }>(`/admin/clear_sent_items/${pathId(id)}`, { method: "DELETE" });
export const showAdminAddressCredential = (id: number | string) => apiFetch<{ jwt: string }>(`/admin/show_password/${pathId(id)}`);
export const fetchAdminMails = (limit = 20, offset = 0, address = "") => apiFetch<AdminMailListResponse>(withParams("/admin/mails", { limit, offset, address }));
export const deleteAdminMail = (id: number | string) => apiFetch<{ success: boolean }>(`/admin/mails/${pathId(id)}`, { method: "DELETE" });
export const fetchAdminSendbox = (limit = 20, offset = 0, address = "") => apiFetch<AdminSendboxResponse>(withParams("/admin/sendbox", { limit, offset, address }));
export const deleteAdminSendboxMail = (id: number | string) => apiFetch<{ success: boolean }>(`/admin/sendbox/${pathId(id)}`, { method: "DELETE" });
export const fetchAdminAccountSettings = () => apiFetch<Record<string, unknown>>("/admin/account_settings");
export const saveAdminAccountSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/account_settings", { method: "POST", body: payload });
export const fetchAdminWebhookSettings = () => apiFetch<Record<string, unknown>>("/admin/webhook/settings");
export const saveAdminWebhookSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/webhook/settings", { method: "POST", body: payload });
export const fetchAdminUsers = (limit = 20, offset = 0, query = "") => apiFetch<{ results: AdminUser[]; count: number }>(withParams("/admin/users", { limit, offset, query }));
export const createAdminUser = (payload: { email: string; password: string }) => apiFetch<{ success: boolean }>("/admin/users", { method: "POST", body: payload });
export const deleteAdminUser = (id: number | string) => apiFetch<{ success: boolean }>(`/admin/users/${pathId(id)}`, { method: "DELETE" });
export const resetAdminUserPassword = (id: number | string, password: string) => apiFetch<{ success: boolean }>(`/admin/users/${pathId(id)}/reset_password`, { method: "POST", body: { password } });
export const fetchAdminUserRoles = () => apiFetch<Array<{ role: string; domains?: string[]; prefix?: string }>>("/admin/user_roles");
export const updateAdminUserRole = (user_id: number | string, role_text: string) => apiFetch<{ success: boolean }>("/admin/user_roles", { method: "POST", body: { user_id, role_text } });

export const fetchAdminAddressSenders = (limit = 20, offset = 0, address = "") => apiFetch<{ results: Array<{ id: number; address: string; enabled?: number | boolean; balance?: number; created_at?: string; updated_at?: string }>; count: number }>(withParams("/admin/address_sender", { limit, offset, address }));
export const updateAdminAddressSender = (payload: { address_id: number | string; address: string; enabled: boolean; balance: number }) => apiFetch<{ success: boolean }>("/admin/address_sender", { method: "POST", body: payload });
export const deleteAdminAddressSender = (id: number | string) => apiFetch<{ success: boolean }>(`/admin/address_sender/${pathId(id)}`, { method: "DELETE" });
export const fetchAdminUserSettings = () => apiFetch<Record<string, unknown>>("/admin/user_settings");
export const saveAdminUserSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/user_settings", { method: "POST", body: payload });
export const fetchAdminOauth2Settings = () => apiFetch<Array<Record<string, unknown>>>("/admin/user_oauth2_settings");
export const saveAdminOauth2Settings = (payload: Array<Record<string, unknown>>) => apiFetch<{ success: boolean }>("/admin/user_oauth2_settings", { method: "POST", body: payload });
export const fetchAdminIpBlacklistSettings = () => apiFetch<Record<string, unknown>>("/admin/ip_blacklist/settings");
export const saveAdminIpBlacklistSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/ip_blacklist/settings", { method: "POST", body: payload });
export const fetchAdminAiExtractSettings = () => apiFetch<Record<string, unknown>>("/admin/ai_extract/settings");
export const saveAdminAiExtractSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/ai_extract/settings", { method: "POST", body: payload });
export const fetchAdminUnknownMails = (limit = 20, offset = 0) => apiFetch<AdminMailListResponse>(withParams("/admin/mails_unknow", { limit, offset }));
export const fetchAdminMailWebhookSettings = () => apiFetch<Record<string, unknown>>("/admin/mail_webhook/settings");
export const saveAdminMailWebhookSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/mail_webhook/settings", { method: "POST", body: payload });
export const testAdminMailWebhookSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/mail_webhook/test", { method: "POST", body: payload });
export const fetchAdminAutoCleanup = () => apiFetch<Record<string, unknown>>("/admin/auto_cleanup");
export const saveAdminAutoCleanup = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/auto_cleanup", { method: "POST", body: payload });
export const runAdminCleanup = (cleanType: string, cleanDays: number) => apiFetch<{ success: boolean }>("/admin/cleanup", { method: "POST", body: { cleanType, cleanDays } });
export const fetchAdminDbVersion = () => apiFetch<Record<string, unknown>>("/admin/db_version");
export const initializeAdminDb = () => apiFetch<Record<string, unknown>>("/admin/db_initialize", { method: "POST" });
export const migrateAdminDb = () => apiFetch<Record<string, unknown>>("/admin/db_migration", { method: "POST" });
export const fetchAdminTelegramStatus = () => apiFetch<Record<string, unknown>>("/admin/telegram/status");
export const initAdminTelegram = () => apiFetch<Record<string, unknown>>("/admin/telegram/init", { method: "POST" });
export const fetchAdminTelegramSettings = () => apiFetch<Record<string, unknown>>("/admin/telegram/settings");
export const saveAdminTelegramSettings = (payload: Record<string, unknown>) => apiFetch<{ success: boolean }>("/admin/telegram/settings", { method: "POST", body: payload });
export const sendMailByAdmin = (payload: { from_name?: string; from_mail: string; to_name?: string; to_mail: string; subject: string; content: string; is_html: boolean }) => apiFetch<{ status: string }>("/admin/send_mail", { method: "POST", body: payload });
export const sendMailByAdminBinding = (payload: { from?: string | { email: string; name?: string }; to: string[]; subject: string; html?: string; text?: string }) => apiFetch<{ status: string }>("/admin/send_mail_by_binding", { method: "POST", body: payload });
export const fetchAdminRoleAddressConfig = () => apiFetch<{ configs: Record<string, { maxAddressCount?: number }> }>("/admin/role_address_config");
export const saveAdminRoleAddressConfig = (configs: Record<string, { maxAddressCount?: number }>) => apiFetch<{ success: boolean }>("/admin/role_address_config", { method: "POST", body: { configs } });
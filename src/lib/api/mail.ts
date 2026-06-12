import { apiFetch } from "./client";

const pathId = (value: number | string) => encodeURIComponent(String(value));
import type { MailListResponse, RawMail, SendboxResponse, SendMailPayload } from "@/types/mail";

export const fetchMails = (limit = 20, offset = 0) => apiFetch<MailListResponse>(`/api/mails?limit=${limit}&offset=${offset}`);
export const fetchMail = (id: number | string) => apiFetch<RawMail>(`/api/mail/${pathId(id)}`);
export const deleteMail = (id: number | string) => apiFetch<string>(`/api/mails/${pathId(id)}`, { method: "DELETE" });
export const fetchSendbox = (limit = 20, offset = 0, token?: string) => apiFetch<SendboxResponse>(`/api/sendbox?limit=${limit}&offset=${offset}`, { token });
export const deleteSendboxMail = (id: number | string, token?: string) => apiFetch<string>(`/api/sendbox/${pathId(id)}`, { method: "DELETE", token });
export const sendMail = (payload: SendMailPayload) => apiFetch("/api/send_mail", { method: "POST", body: payload });

export const requestSendMailAccess = () => apiFetch<{ status: string }>("/api/request_send_mail_access", { method: "POST", body: {} });
export const getAttachmentPutUrl = (key: string) => apiFetch<{ url: string }>("/api/attachment/put_url", { method: "POST", body: { key } });
export const getAttachmentGetUrl = (key: string) => apiFetch<{ url: string }>("/api/attachment/get_url", { method: "POST", body: { key } });
export const listAttachments = () => apiFetch<{ results: Array<{ key: string }> }>("/api/attachment/list");
export const deleteAttachmentObject = (key: string) => apiFetch<{ success: boolean }>("/api/attachment/delete", { method: "POST", body: { key } });

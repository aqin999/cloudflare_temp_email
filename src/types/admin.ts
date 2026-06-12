import type { MailListResponse, RawMail, SendboxResponse, SentMail } from "@/types/mail";

export interface AdminAddress {
  id: number;
  name: string;
  created_at?: string;
  updated_at?: string;
  source_meta?: string;
  mail_count?: number;
  send_count?: number;
}

export interface AdminAddressListResponse {
  results: AdminAddress[];
  count: number;
}

export interface AdminStatistics {
  mailCount?: number;
  addressCount?: number;
  activeAddressCount7days?: number;
  activeAddressCount30days?: number;
  userCount?: number;
  sendMailCount?: number;
}

export interface AdminNewAddressPayload {
  name: string;
  domain: string;
  enablePrefix?: boolean;
  enableRandomSubdomain?: boolean;
}

export interface AdminNewAddressResponse {
  address: string;
  jwt?: string;
  address_id?: number;
}

export type AdminMailListResponse = MailListResponse;
export type AdminRawMail = RawMail;
export type AdminSendboxResponse = SendboxResponse;
export type AdminSentMail = SentMail;


export interface AdminUser {
  id: number;
  user_email: string;
  role_text?: string;
  address_count?: number;
  created_at?: string;
  updated_at?: string;
}

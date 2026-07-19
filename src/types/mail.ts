export interface RawMail {
  id: number;
  raw?: string;
  message?: string;
  text?: string;
  subject?: string;
  source?: string;
  envelopeSource?: string;
  address?: string;
  created_at?: string;
  metadata?: unknown;
  attachments?: MailAttachment[];
}

export interface MailAttachment {
  filename: string;
  mimeType?: string;
  size?: number;
  url?: string;
  inlineUrl?: string;
  blob?: Blob;
  contentId?: string;
  disposition?: string | null;
  related?: boolean;
}

export interface ParsedMail extends RawMail {
  raw: string;
  subject: string;
  source: string;
  address: string;
  created_at: string;
  message: string;
  text: string;
  attachments: MailAttachment[];
}

export interface MailListResponse {
  results: RawMail[];
  count: number;
}

export interface SentMail {
  id: number;
  address?: string;
  to_mail?: string;
  subject?: string;
  content?: string;
  raw?: string;
  is_html?: boolean;
  created_at?: string;
}

export interface SendboxResponse {
  results: SentMail[];
  count: number;
}

export interface SendMailPayload {
  from_name?: string;
  to_mail: string;
  to_name?: string;
  subject: string;
  content: string;
  is_html: boolean;
}

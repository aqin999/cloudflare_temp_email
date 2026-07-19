import type { ParsedMail, RawMail } from "@/types/mail";
import { stripHtml } from "@/utils/sanitize";
import { decodeMimeWords, getRawHeader } from "@/utils/mail-summary";

function normalizeContentId(contentId?: string) {
  return contentId?.trim().replace(/^<|>$/g, "");
}

function getSubjectFromRaw(raw: string) {
  return decodeMimeWords(getRawHeader(raw, "Subject"));
}

function getSourceFromRaw(raw: string) {
  return decodeMimeWords(getRawHeader(raw, "From"));
}

function isImageMimeType(mimeType?: string) {
  return /^image\//i.test(mimeType || "");
}

function toUint8Array(content: unknown) {
  if (!content) return null;
  if (content instanceof Uint8Array) return content;
  if (content instanceof ArrayBuffer) return new Uint8Array(content);
  if (ArrayBuffer.isView(content)) return new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
  if (typeof content === "string") return new TextEncoder().encode(content);
  return null;
}

function toBlobPart(content: unknown): BlobPart {
  const bytes = toUint8Array(content);
  if (!bytes) return "";
  const copy = new Uint8Array(bytes);
  return copy.buffer;
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function buildInlineDataUrl(content: unknown, mimeType?: string, contentId?: string) {
  if (!normalizeContentId(contentId) || !isImageMimeType(mimeType)) return "";
  const bytes = toUint8Array(content);
  if (!bytes) return "";
  return `data:${mimeType || "application/octet-stream"};base64,${bytesToBase64(bytes)}`;
}

function replaceCidReferences(html: string, contentId: string | undefined, url: string) {
  const normalized = normalizeContentId(contentId);
  if (!normalized || !url) return html;
  const variants = Array.from(new Set([
    normalized,
    `<${normalized}>`,
    encodeURIComponent(normalized),
    encodeURIComponent(`<${normalized}>`),
  ]));
  let result = html;
  for (const cid of variants) {
    const escaped = cid.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(`cid:${escaped}`, "gi"), url);
  }
  return result;
}

async function parseWithWasm(base: ParsedMail): Promise<ParsedMail | null> {
  try {
    const { parse_message } = await import("mail-parser-wasm");
    const parsedEmail = parse_message(base.raw);
    let message = parsedEmail.body_html || parsedEmail.text || "";
    const attachments = (parsedEmail.attachments || []).map((attachment) => {
      const content = attachment.content;
      const mimeType = attachment.content_type || "application/octet-stream";
      const blob = new Blob([toBlobPart(content)], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const contentId = normalizeContentId(attachment.content_id);
      const inlineUrl = buildInlineDataUrl(content, mimeType, contentId);
      if (contentId) message = replaceCidReferences(message, attachment.content_id, inlineUrl || url);
      return {
        filename: attachment.filename || contentId || "attachment",
        mimeType,
        size: blob.size,
        blob,
        url,
        inlineUrl,
        contentId,
        related: Boolean(contentId),
      };
    });
    if (!message) return null;
    return {
      ...base,
      source: parsedEmail.sender || base.source || getSourceFromRaw(base.raw),
      subject: parsedEmail.subject || base.subject || getSubjectFromRaw(base.raw),
      message,
      text: parsedEmail.text || stripHtml(message),
      attachments,
    };
  } catch (error) {
    console.warn("Failed to parse mail with mail-parser-wasm", error);
    return null;
  }
}

function inlineCidImages(html: string, attachments: ParsedMail["attachments"]) {
  let result = html;
  for (const attachment of attachments) {
    const cid = normalizeContentId(attachment.contentId);
    const replacementUrl = attachment.inlineUrl || attachment.url;
    if (!cid || !replacementUrl) continue;
    const escaped = cid.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(`cid:${escaped}`, "gi"), replacementUrl);
  }
  return result;
}

export async function parseMail(item: RawMail): Promise<ParsedMail> {
  const headerSource = getSourceFromRaw(item.raw || "");
  const base: ParsedMail = {
    id: item.id,
    raw: item.raw || "",
    subject: item.subject || getSubjectFromRaw(item.raw || ""),
    source: headerSource || item.source || "",
    envelopeSource: item.envelopeSource || (headerSource && item.source && headerSource !== item.source ? item.source : undefined),
    address: item.address || "",
    created_at: item.created_at || "",
    message: item.message || "",
    text: item.text || "",
    metadata: item.metadata,
    attachments: item.attachments || [],
  };

  if (!base.raw || (base.message && base.text)) {
    base.subject = base.subject || getSubjectFromRaw(base.raw);
    base.source = base.source || getSourceFromRaw(base.raw);
    base.message = base.message || base.text || "";
    base.text = base.text || stripHtml(base.message);
    return base;
  }

  try {
    const wasmParsed = await parseWithWasm(base);
    if (wasmParsed?.message) return wasmParsed;
  } catch {
    // fallback below
  }

  try {
    const { default: PostalMime } = await import("postal-mime");
    const parsed = await PostalMime.parse(base.raw);
    const from = parsed.from?.address
      ? parsed.from.name
        ? `${parsed.from.name} <${parsed.from.address}>`
        : parsed.from.address
      : base.source || getSourceFromRaw(base.raw);
    const html = parsed.html || parsed.text || base.raw;
    const attachments = (parsed.attachments || []).map((attachment) => {
      const content = attachment.content;
      const blob = new Blob([toBlobPart(content)], { type: attachment.mimeType });
      const contentId = normalizeContentId(attachment.contentId);
      return {
        filename: attachment.filename || contentId || "attachment",
        mimeType: attachment.mimeType,
        size: blob.size,
        blob,
        url: URL.createObjectURL(blob),
        inlineUrl: buildInlineDataUrl(content, attachment.mimeType, contentId),
        contentId,
        disposition: attachment.disposition,
        related: attachment.related,
      };
    });
    const htmlWithInlineImages = inlineCidImages(html, attachments);
    return {
      ...base,
      subject: parsed.subject || base.subject || getSubjectFromRaw(base.raw),
      source: from,
      message: htmlWithInlineImages,
      text: parsed.text || stripHtml(html),
      attachments,
    };
  } catch (error) {
    console.error("Failed to parse mail", error);
    return {
      ...base,
      subject: base.subject || getSubjectFromRaw(base.raw),
      source: base.source || getSourceFromRaw(base.raw),
      message: base.message || base.raw,
      text: base.text || stripHtml(base.message || base.raw),
    };
  }
}

export function getDownloadEmlUrl(raw: string) {
  return URL.createObjectURL(new Blob([raw], { type: "message/rfc822" }));
}


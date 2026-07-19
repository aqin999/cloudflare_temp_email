import type { RawMail } from "@/types/mail";

function unfoldHeaders(raw: string) {
  const head = raw.split(/\r?\n\r?\n/, 1)[0] || "";
  return head.replace(/\r?\n[\t ]+/g, " ");
}

export function getRawHeader(raw: string, name: string) {
  const headers = unfoldHeaders(raw);
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = headers.match(new RegExp(`^${escaped}:\\s*([\\s\\S]*?)(?=\\r?\\n[^\\s:]+:|$)`, "im"));
  return match?.[1]?.trim() || "";
}

function decodeQuotedPrintableWord(value: string) {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === "_") {
      bytes.push(32);
      continue;
    }
    if (char === "=" && /^[0-9a-f]{2}$/i.test(value.slice(i + 1, i + 3))) {
      bytes.push(Number.parseInt(value.slice(i + 1, i + 3), 16));
      i += 2;
      continue;
    }
    bytes.push(char.charCodeAt(0));
  }
  return new Uint8Array(bytes);
}

function decodeBytes(bytes: Uint8Array, charset: string) {
  try {
    return new TextDecoder(charset || "utf-8").decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

export function decodeMimeWords(value: string) {
  return value.replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_match, charset: string, encoding: string, body: string) => {
    try {
      if (encoding.toLowerCase() === "b") {
        const binary = atob(body.replace(/\s/g, ""));
        return decodeBytes(Uint8Array.from(binary, (char) => char.charCodeAt(0)), charset);
      }
      return decodeBytes(decodeQuotedPrintableWord(body), charset);
    } catch {
      return body;
    }
  }).replace(/\s{2,}/g, " ").trim();
}

function getHeaderFromBlock(headerBlock: string, name: string) {
  const headers = headerBlock.replace(/\r?\n[\t ]+/g, " ");
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = headers.match(new RegExp(`^${escaped}:\\s*([\\s\\S]*?)(?=\\r?\\n[^\\s:]+:|$)`, "im"));
  return match?.[1]?.trim() || "";
}

function parseContentType(value: string) {
  const [type = ""] = value.split(";");
  const charset = value.match(/charset=["']?([^;"']+)/i)?.[1]?.trim() || "utf-8";
  const boundary = value.match(/boundary=["']?([^;"']+)/i)?.[1]?.trim() || "";
  return { type: type.trim().toLowerCase(), charset, boundary };
}

function splitHeaderBody(raw: string) {
  const match = raw.match(/\r?\n\r?\n/);
  if (!match || match.index === undefined) return { headers: "", body: raw };
  const bodyStart = match.index + match[0].length;
  return { headers: raw.slice(0, match.index), body: raw.slice(bodyStart) };
}

function decodeQuotedPrintableBody(value: string) {
  const bytes: number[] = [];
  const normalized = value.replace(/=\r?\n/g, "");
  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i];
    if (char === "=" && /^[0-9a-f]{2}$/i.test(normalized.slice(i + 1, i + 3))) {
      bytes.push(Number.parseInt(normalized.slice(i + 1, i + 3), 16));
      i += 2;
      continue;
    }
    const code = normalized.charCodeAt(i);
    if (code <= 0xff) bytes.push(code);
    else {
      const encoded = new TextEncoder().encode(char);
      bytes.push(...encoded);
    }
  }
  return new Uint8Array(bytes);
}

function decodeTransferBody(value: string, encoding: string, charset: string) {
  const normalizedEncoding = encoding.trim().toLowerCase();
  try {
    if (normalizedEncoding === "base64") {
      const binary = atob(value.replace(/\s/g, ""));
      return decodeBytes(Uint8Array.from(binary, (char) => char.charCodeAt(0)), charset);
    }
    if (normalizedEncoding === "quoted-printable") {
      return decodeBytes(decodeQuotedPrintableBody(value), charset);
    }
  } catch {
    // fall through to raw text
  }
  return value;
}

function stripTags(value: string) {
  return value.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function splitMultipart(body: string, boundary: string) {
  if (!boundary) return [];
  const marker = `--${boundary}`;
  return body
    .split(marker)
    .slice(1)
    .map((part) => part.replace(/^\r?\n/, ""))
    .filter((part) => part.trim() && !part.trim().startsWith("--"));
}

function collectTextParts(rawPart: string, depth = 0): Array<{ type: "plain" | "html"; text: string }> {
  if (!rawPart || depth > 8) return [];
  const { headers, body } = splitHeaderBody(rawPart);
  const contentType = parseContentType(getHeaderFromBlock(headers, "Content-Type") || "text/plain; charset=utf-8");
  const transferEncoding = getHeaderFromBlock(headers, "Content-Transfer-Encoding");
  const disposition = getHeaderFromBlock(headers, "Content-Disposition").toLowerCase();
  if (disposition.includes("attachment")) return [];

  if (contentType.type.startsWith("multipart/")) {
    return splitMultipart(body, contentType.boundary).flatMap((part) => collectTextParts(part, depth + 1));
  }

  if (contentType.type === "text/plain" || contentType.type === "text/html" || (!contentType.type && body)) {
    const decoded = decodeTransferBody(body, transferEncoding, contentType.charset);
    return [{ type: contentType.type === "text/html" ? "html" : "plain", text: decoded }];
  }

  return [];
}

function normalizePreview(value: string) {
  return value
    .replace(/^\s*[-_=]{3,}\s*$/gm, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

function bodyPreview(raw: string) {
  const parts = collectTextParts(raw);
  const plain = parts.find((part) => part.type === "plain" && part.text.trim());
  const html = parts.find((part) => part.type === "html" && part.text.trim());
  if (plain) return normalizePreview(stripTags(plain.text));
  if (html) return normalizePreview(stripTags(html.text));

  const body = raw.split(/\r?\n\r?\n/).slice(1).join("\n\n");
  const transferEncoding = getRawHeader(raw, "Content-Transfer-Encoding");
  const contentType = parseContentType(getRawHeader(raw, "Content-Type") || "text/plain; charset=utf-8");
  return normalizePreview(stripTags(decodeTransferBody(body, transferEncoding, contentType.charset)));
}

function looksEncodedOrHtml(value: string) {
  return /=([0-9A-F]{2}|\r?\n)/i.test(value)
    || /Content-Transfer-Encoding|Content-Type:|<!doctype|<html|<body|<table|<div/i.test(value)
    || /=[A-Z0-9]{2}/.test(value);
}

export function summarizeMail(item: RawMail): RawMail {
  if (!item.raw) return item;
  const subject = item.subject || decodeMimeWords(getRawHeader(item.raw, "Subject"));
  const headerFrom = decodeMimeWords(getRawHeader(item.raw, "From"));
  const from = headerFrom || item.source;
  const rawPreview = bodyPreview(item.raw);
  const existingText = item.text || (item.message ? stripTags(item.message) : "");
  const text = rawPreview || (looksEncodedOrHtml(existingText) ? bodyPreview(item.raw) : normalizePreview(stripTags(existingText)));
  return {
    ...item,
    subject: subject || item.subject,
    source: from || item.source,
    envelopeSource: item.envelopeSource || (headerFrom && item.source && headerFrom !== item.source ? item.source : undefined),
    text,
  };
}

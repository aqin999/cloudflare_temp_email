import type { SentMail } from "@/types/mail";

interface SentPayload {
  version?: string;
  from_name?: string;
  to_name?: string;
  to_mail?: string;
  subject?: string;
  content?: string;
  is_html?: boolean;
  geoData?: GeoData;
}

export interface GeoData {
  ip?: string;
  country?: string;
  city?: string;
  timezone?: string;
  postalCode?: string;
  region?: string;
  latitude?: number;
  longitude?: number;
  regionCode?: string;
  asOrganization?: string;
  [key: string]: unknown;
}

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripHtml(value: string) {
  return decodeHtmlEntities(value)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseSentPayload(mail?: SentMail | null) {
  const raw = mail?.content || mail?.raw || "";
  let payload: SentPayload | null = null;

  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        payload = JSON.parse(trimmed) as SentPayload;
      } catch {
        payload = null;
      }
    }
  }

  const content = payload?.content ?? mail?.content ?? mail?.raw ?? "";
  const isHtml = Boolean(mail?.is_html ?? payload?.is_html);
  const previewSource = isHtml ? stripHtml(String(content)) : decodeHtmlEntities(String(content)).replace(/\s+/g, " ").trim();

  return {
    id: mail?.id,
    from: mail?.address || "未知发件地址",
    fromName: payload?.from_name || "",
    to: mail?.to_mail || payload?.to_mail || "未知收件人",
    toName: payload?.to_name || "",
    subject: mail?.subject || payload?.subject || "无主题",
    content,
    preview: previewSource,
    isHtml,
    raw,
    geoData: payload?.geoData,
    payload,
  };
}

export function formatGeoData(geo?: GeoData | null) {
  if (!geo) return [] as Array<{ label: string; value: string }>;
  const rows: Array<{ label: string; value?: unknown }> = [
    { label: "IP", value: geo.ip },
    { label: "国家/地区", value: geo.country },
    { label: "区域", value: geo.region },
    { label: "区域代码", value: geo.regionCode },
    { label: "城市", value: geo.city },
    { label: "邮编", value: geo.postalCode },
    { label: "时区", value: geo.timezone },
    { label: "经纬度", value: geo.latitude != null && geo.longitude != null ? `${geo.latitude}, ${geo.longitude}` : "" },
    { label: "网络组织", value: geo.asOrganization },
  ];
  return rows
    .map((row) => ({ label: row.label, value: row.value == null ? "" : String(row.value) }))
    .filter((row) => row.value.trim());
}

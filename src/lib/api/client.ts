import { getStoredHeader, getStoredToken, clearStoredHeader, clearStoredToken } from "@/lib/auth/token";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";
const DEFAULT_TIMEOUT_MS = 15_000;

const cleanHeader = (value?: string | null) => {
  if (!value) return "";
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "undefined" || trimmed === "null") return "";
  if (/[^\t\x20-\x7e\x80-\xff]/.test(trimmed)) return "";
  return trimmed;
};

export interface ApiFetchOptions {
  method?: string;
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

async function readErrorBody(res: Response) {
  const contentType = res.headers.get("content-type") || "";
  const text = await res.text();
  if (!text) return `Request failed: ${res.status} ${res.statusText}`;
  if (!contentType.includes("application/json")) return text;
  try {
    const data = JSON.parse(text) as { message?: unknown; error?: unknown; detail?: unknown } | string;
    if (typeof data === "string") return data;
    return String(data.message || data.error || data.detail || text);
  } catch {
    return text;
  }
}

function handleAuthFailure(path: string, status: number) {
  if (status !== 401) return;
  if (path.startsWith("/admin")) {
    return;
  } else if (path.startsWith("/user_api")) {
    clearStoredHeader("user");
    clearStoredHeader("userAccess");
  } else if (path.startsWith("/api")) {
    clearStoredToken();
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("mailbox-token-changed"));
    window.dispatchEvent(new Event("admin-auth-changed"));
  }
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const method = options.method || "GET";
  const hasBody = options.body != null;
  const headers: Record<string, string> = {
    "x-lang": "zh",
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };

  const token = cleanHeader(options.token || getStoredToken());
  const customAuth = cleanHeader(getStoredHeader("custom"));
  const adminAuth = cleanHeader(getStoredHeader("admin"));
  const userToken = cleanHeader(getStoredHeader("user"));
  const userAccessToken = cleanHeader(getStoredHeader("userAccess"));

  if (token) headers.Authorization = `Bearer ${token}`;
  if (customAuth) headers["x-custom-auth"] = customAuth;
  if (adminAuth) headers["x-admin-auth"] = adminAuth;
  if (userToken) headers["x-user-token"] = userToken;
  if (userAccessToken) headers["x-user-access-token"] = userAccessToken;

  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    const message = aborted ? `请求超时（${options.timeoutMs ?? DEFAULT_TIMEOUT_MS}ms）` : error instanceof Error ? error.message : String(error);
    throw new Error(`网络请求失败：${message}。请检查 API 地址 ${API_BASE || "当前域名"}、Cloudflare CORS/安全规则，以及接口 ${path} 是否存在。`);
  } finally {
    globalThis.clearTimeout(timeout);
  }

  if (!res.ok) {
    const text = await readErrorBody(res);
    handleAuthFailure(path, res.status);
    const adminHint = path.startsWith("/admin") && res.status === 401
      ? " 管理后台 401：请确认管理员密码 ADMIN_PASSWORDS 正确；如果 Worker 同时配置了 PASSWORDS，还需要填写站点访问密码。"
      : "";
    throw new Error(`${text}${adminHint}`);
  }

  if (res.status === 204) return undefined as T;
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return (await res.text()) as T;
  }
  return res.json() as Promise<T>;
}

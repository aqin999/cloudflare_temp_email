const TOKEN_KEY = "jwt";
const CUSTOM_AUTH_KEY = "auth";
const ADMIN_AUTH_KEY = "adminAuth";
const USER_TOKEN_KEY = "userJwt";
const USER_ACCESS_TOKEN_KEY = "userAccessToken";

const canUseStorage = () => typeof window !== "undefined";

export function getStoredToken() {
  if (!canUseStorage()) return "";
  return window.localStorage.getItem(TOKEN_KEY) || "";
}

export function setStoredToken(token: string) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(TOKEN_KEY, token || "");
}

export function clearStoredToken() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(TOKEN_KEY);
}

function headerKey(name: "custom" | "admin" | "user" | "userAccess") {
  if (name === "custom") return CUSTOM_AUTH_KEY;
  if (name === "admin") return ADMIN_AUTH_KEY;
  if (name === "userAccess") return USER_ACCESS_TOKEN_KEY;
  return USER_TOKEN_KEY;
}

export function getStoredHeader(name: "custom" | "admin" | "user" | "userAccess") {
  if (!canUseStorage()) return "";
  return window.localStorage.getItem(headerKey(name)) || "";
}

export function setStoredHeader(name: "custom" | "admin" | "user" | "userAccess", value: string) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(headerKey(name), value || "");
}

export function clearStoredHeader(name: "custom" | "admin" | "user" | "userAccess") {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(headerKey(name));
}

export function hasStoredToken() {
  return Boolean(getStoredToken());
}

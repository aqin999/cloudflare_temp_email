"use client";

import { usePathname } from "next/navigation";
import { MailApp } from "@/components/layout/mail-app";

const workspacePaths = new Set([
  "/inbox",
  "/send",
  "/compose",
  "/addresses",
  "/attachments",
  "/user",
  "/settings",
]);

function normalizePath(pathname: string | null) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function isWorkspacePath(pathname: string | null) {
  const path = normalizePath(pathname);
  if (workspacePaths.has(path)) return true;
  if (path === "/admin") return true;
  return path.startsWith("/admin/") && path !== "/admin/login";
}

export function WorkspaceRouteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return isWorkspacePath(pathname) ? <MailApp /> : <>{children}</>;
}

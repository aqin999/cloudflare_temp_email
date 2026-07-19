import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/lib/query/query-provider";
import { DocumentTitle } from "@/components/layout/document-title";
import { WorkspaceRouteShell } from "@/components/layout/workspace-route-shell";

export const metadata: Metadata = {
  title: "自用自建邮箱",
  description: "现代化 Cloudflare 邮件前端",
};

const themeInitializer = `
try {
  var stored = JSON.parse(localStorage.getItem("mailbox-store") || "{}");
  var state = stored && stored.state ? stored.state : {};
  var theme = ["emerald", "ocean", "cyan", "indigo", "graphite"].includes(state.accentTheme) ? state.accentTheme : "emerald";
  document.documentElement.dataset.accentTheme = theme;
  document.documentElement.classList.toggle("dark", Boolean(state.darkMode));
} catch (_) {
  document.documentElement.dataset.accentTheme = "emerald";
}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInitializer }} /></head>
      <body>
        <QueryProvider><DocumentTitle /><WorkspaceRouteShell>{children}</WorkspaceRouteShell></QueryProvider>
      </body>
    </html>
  );
}

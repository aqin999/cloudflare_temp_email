import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/lib/query/query-provider";
import { DocumentTitle } from "@/components/layout/document-title";

export const metadata: Metadata = {
  title: "自用自建邮箱",
  description: "现代化 Cloudflare 邮件前端",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        <QueryProvider><DocumentTitle />{children}</QueryProvider>
      </body>
    </html>
  );
}

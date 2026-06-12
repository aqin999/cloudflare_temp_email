"use client";

import { useMemo } from "react";
import { buildMailHtmlCompatDocument, buildMailHtmlDocument, type RemoteImageMode } from "@/utils/mail-html";
import { cn } from "@/lib/utils";

export type MailDisplayMode = "original" | "fit";

export function ShadowMailContent({ html, className = "", mode = "original", remoteImages = "allow" }: { html: string; className?: string; mode?: MailDisplayMode; remoteImages?: RemoteImageMode }) {
  const srcDoc = useMemo(() => {
    const fitWidth = mode === "fit";
    return remoteImages === "allow"
      ? buildMailHtmlCompatDocument(html || "", { fitWidth, darkMode: false })
      : buildMailHtmlDocument(html || "", { fitWidth, darkMode: false, remoteImages });
  }, [html, mode, remoteImages]);

  return (
    <iframe
      title="邮件内容"
      srcDoc={srcDoc}
      className={cn("h-[72vh] min-h-[620px] w-full border-0 bg-white", className)}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
    />
  );
}


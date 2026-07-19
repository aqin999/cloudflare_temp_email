"use client";

import { ArrowLeft, ArrowRight, Copy, Eye, EyeOff, FileText, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { deleteSendboxMail } from "@/lib/api/mail";
import type { SentMail } from "@/types/mail";
import { buildMailHtmlDocument } from "@/utils/mail-html";
import { sanitizeHtml } from "@/utils/sanitize";
import { formatDate } from "@/utils/format";
import { formatGeoData, parseSentPayload } from "@/utils/sent-mail";

export function SentDetail({
  mail,
  onBack,
  onDeleted,
  onDelete,
  showBackButton = false,
}: {
  mail?: SentMail | null;
  onBack?: () => void;
  onDeleted?: () => void;
  onDelete?: (id: number) => Promise<unknown> | unknown;
  showBackButton?: boolean;
}) {
  const queryClient = useQueryClient();
  const [showRaw, setShowRaw] = useState(false);
  const [showGeo, setShowGeo] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: async (id: number) => (onDelete ? await onDelete(id) : await deleteSendboxMail(id)),
    onSuccess: async () => {
      setDeleteDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["sendbox"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "sendbox"] });
      onDeleted?.();
    },
  });

  if (!mail) {
    return (
      <div className="grid h-full place-items-center bg-slate-50/70 p-10 text-center text-sm text-muted-foreground dark:bg-slate-950/30">
        请选择一封已发送邮件查看。
      </div>
    );
  }

  const parsed = parseSentPayload(mail);
  const html = sanitizeHtml(String(parsed.content || ""));
  const srcDoc = buildMailHtmlDocument(html, { fitWidth: true });
  const sender = parsed.fromName ? `${parsed.fromName} <${parsed.from}>` : parsed.from;
  const recipient = parsed.toName ? `${parsed.toName} <${parsed.to}>` : parsed.to;
  const geoRows = formatGeoData(parsed.geoData);

  const copyMeta = async () => {
    const text = [
      `主题：${parsed.subject}`,
      `发件人：${sender}`,
      `收件人：${recipient}`,
      `时间：${formatDate(mail.created_at)}`,
      `类型：${parsed.isHtml ? "HTML" : "纯文本"}`,
    ].join("\n");
    await navigator.clipboard?.writeText(text);
  };

  return (
    <section aria-label="发件详情" className="h-full overflow-auto bg-[#f3f6fa] p-4 dark:bg-slate-950/30 lg:p-5">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className={`mb-2 flex items-center gap-2 ${showBackButton ? "" : "lg:hidden"}`}>
              <Button variant="ghost" size="sm" onClick={onBack}>
                <ArrowLeft className="h-4 w-4" /> 返回
              </Button>
            </div>
            <h2 className="line-clamp-2 text-xl font-bold tracking-tight lg:text-2xl">{parsed.subject}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{formatDate(mail.created_at)}</p>
          </div>
          <Badge variant="secondary">ID #{mail.id}</Badge>
        </div>

        <Card className="space-y-3 p-4 text-sm">
          <div className="grid gap-3 md:grid-cols-[80px_minmax(0,1fr)]">
            <span className="text-muted-foreground">发件人</span>
            <span className="min-w-0 break-all font-medium">{sender}</span>
          </div>
          <div className="grid gap-3 md:grid-cols-[80px_minmax(0,1fr)]">
            <span className="text-muted-foreground">收件人</span>
            <span className="min-w-0 break-all font-medium">{recipient}</span>
          </div>
          <div className="grid gap-3 md:grid-cols-[80px_minmax(0,1fr)]">
            <span className="text-muted-foreground">类型</span>
            <span className="flex items-center gap-2">
              <Badge variant="outline">{parsed.isHtml ? "HTML" : "纯文本"}</Badge>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">已发送</span>
            </span>
          </div>
        </Card>

        <div className="flex flex-wrap gap-2 rounded-xl border bg-white/80 p-2 shadow-sm dark:bg-slate-950/80">
          <Button variant="outline" size="sm" onClick={copyMeta}>
            <Copy className="h-4 w-4" /> 复制信息
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowRaw((value) => !value)}>
            <FileText className="h-4 w-4" /> {showRaw ? "收起原文" : "查看原文"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowGeo((value) => !value)} disabled={!geoRows.length}>
            {showGeo ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showGeo ? "收起发件信息" : "显示发件信息"}
          </Button>
          <Button variant="destructive" size="sm" disabled={mutation.isPending} onClick={() => { mutation.reset(); setDeleteDialogOpen(true); }}>
            <Trash2 className="h-4 w-4" /> 删除
          </Button>
        </div>

        {showGeo && !!geoRows.length && (
          <Card className="p-4">
            <div className="mb-3 text-sm font-semibold">发件信息</div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {geoRows.map((row) => (
                <div key={row.label} className="rounded-xl border bg-slate-50 p-3 text-sm dark:bg-slate-900/40">
                  <div className="text-xs text-muted-foreground">{row.label}</div>
                  <div className="mt-1 break-all font-medium">{row.value}</div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {showRaw && (
          <Card className="p-0">
            <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap bg-slate-950 p-4 text-xs leading-5 text-slate-100">
              {typeof parsed.raw === "string" ? parsed.raw : JSON.stringify(parsed.payload || {}, null, 2)}
            </pre>
          </Card>
        )}

        <Card className="overflow-hidden bg-white p-0 dark:bg-slate-950">
          {parsed.isHtml ? (
            <iframe
              title={parsed.subject || "已发送邮件"}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer"
              srcDoc={srcDoc}
              className="h-[72vh] min-h-[560px] w-full border-0 bg-white dark:bg-slate-950"
            />
          ) : (
            <pre className="whitespace-pre-wrap p-6 text-sm leading-7 text-slate-900">{parsed.content}</pre>
          )}
        </Card>

        <Dialog open={deleteDialogOpen} onOpenChange={(open) => { if (!mutation.isPending) setDeleteDialogOpen(open); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>删除发件记录</DialogTitle>
              <DialogDescription>发件记录删除后无法恢复。确认删除“{parsed.subject}”？</DialogDescription>
            </DialogHeader>
            {mutation.isError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">{mutation.error instanceof Error ? mutation.error.message : "删除发件记录失败"}</div>}
            <DialogFooter>
              <Button variant="outline" disabled={mutation.isPending} onClick={() => setDeleteDialogOpen(false)}>取消</Button>
              <Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate(mail.id)}><Trash2 className="h-4 w-4" />{mutation.isPending ? "删除中..." : "删除记录"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}

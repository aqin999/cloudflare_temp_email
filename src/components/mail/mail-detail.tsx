
"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Expand, FileText, Forward, Languages, Minimize2, Paperclip, Reply, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { ParsedMail } from "@/types/mail";
import { deleteMail } from "@/lib/api/mail";
import { getDownloadEmlUrl } from "@/lib/mail-parser";
import { ShadowMailContent } from "@/components/mail/shadow-mail-content";
import { extractAddress, extractName, formatDate, getInitial } from "@/utils/format";

const T = {
  selectMail: "\u8bf7\u9009\u62e9\u4e00\u5c01\u90ae\u4ef6\u67e5\u770b\u3002",
  back: "\u8fd4\u56de",
  download: "\u4e0b\u8f7d",
  unknown: "\u672a\u77e5",
  noSubject: "\u65e0\u4e3b\u9898",
  recipient: "\u6536\u4ef6\u4eba",
  reply: "\u56de\u590d",
  forward: "\u8f6c\u53d1",
  translating: "\u7ffb\u8bd1\u4e2d",
  translate: "\u7ffb\u8bd1",
  fullscreen: "\u5168\u5c4f",
  exitFullscreen: "\u9000\u51fa\u5168\u5c4f",
  showHtml: "\u663e\u793a HTML \u90ae\u4ef6",
  showText: "\u663e\u793a\u7eaf\u6587\u672c\u90ae\u4ef6",
  delete: "\u5220\u9664",
  translationResult: "\u7ffb\u8bd1\u7ed3\u679c",
  noText: "\u65e0\u7eaf\u6587\u672c\u5185\u5bb9",
  attachments: "\u9644\u4ef6",
  rawSource: "\u67e5\u770b\u539f\u6587",
  hideRaw: "\u6536\u8d77\u539f\u6587",
  originalMail: "\u539f\u90ae\u4ef6",
  forwardedMail: "\u8f6c\u53d1\u90ae\u4ef6",
  sender: "\u53d1\u4ef6\u4eba",
  time: "\u65f6\u95f4",
  subject: "\u4e3b\u9898",
  confirmDelete: "\u5220\u9664\u90ae\u4ef6",
};

type ComposeDraft = { to: string; subject: string; content: string; isHtml?: boolean };

function splitText(text: string, maxLength = 420) {
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining.length > maxLength) {
    const slice = remaining.slice(0, maxLength);
    const breakAt = Math.max(slice.lastIndexOf("\n"), slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "), slice.lastIndexOf(", "), slice.lastIndexOf(" "));
    const end = breakAt > 120 ? breakAt + 1 : maxLength;
    chunks.push(remaining.slice(0, end).trim());
    remaining = remaining.slice(end).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function translateText(text: string) {
  const content = text.slice(0, 4500);
  const chineseChars = content.match(/[\u4e00-\u9fff]/g)?.length || 0;
  const target = chineseChars > Math.max(8, content.length * 0.08) ? "en" : "zh-CN";
  const source = target === "en" ? "zh-CN" : "en";
  const results: string[] = [];
  for (const chunk of splitText(content)) {
    const params = new URLSearchParams({ q: chunk, langpair: `${source}|${target}` });
    const res = await fetch(`https://api.mymemory.translated.net/get?${params.toString()}`);
    const data = await res.json();
    results.push(data?.responseData?.translatedText || "");
  }
  return results.join("\n\n");
}

function formatSize(size?: number) {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function MailDetail({ mail, onBack, onDeleted, onCompose, onDelete, onPrevious, onNext, hasPrevious = false, hasNext = false }: { mail?: ParsedMail | null; onBack?: () => void; onDeleted?: () => void; onCompose?: (draft: ComposeDraft) => void; onDelete?: (id: number) => Promise<unknown> | unknown; onPrevious?: () => void; onNext?: () => void; hasPrevious?: boolean; hasNext?: boolean }) {
  const queryClient = useQueryClient();
  const [translation, setTranslation] = useState("");
  const [translating, setTranslating] = useState(false);
  const [showText, setShowText] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [displayMode, setDisplayMode] = useState<"original" | "fit">("fit");
  const [remoteImages, setRemoteImages] = useState<"allow" | "block">("block");
  const emlUrl = useMemo(() => (mail ? getDownloadEmlUrl(mail.raw || mail.message || mail.text || "") : ""), [mail]);

  useEffect(() => {
    return () => {
      if (emlUrl) URL.revokeObjectURL(emlUrl);
    };
  }, [emlUrl]);

  useEffect(() => {
    const urls = (mail?.attachments || [])
      .map((item) => item.url || "")
      .filter((url) => url.startsWith("blob:"));
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [mail]);

  const mutation = useMutation({
    mutationFn: async (id: number) => (onDelete ? await onDelete(id) : await deleteMail(id)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["mails"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "mails"] });
      onDeleted?.();
    },
  });

  if (!mail) {
    return <div className="grid h-full place-items-center bg-slate-50/70 p-10 text-center text-sm text-muted-foreground dark:bg-slate-950/30">{T.selectMail}</div>;
  }

  const sender = extractName(mail.source);
  const senderAddress = extractAddress(mail.source);
  const subject = mail.subject || T.noSubject;
  const mailHtml = mail.message || mail.text || "";

  const saveDraft = (draft: ComposeDraft) => {
    localStorage.setItem("compose-draft", JSON.stringify(draft));
    onCompose?.(draft);
  };

  const handleReply = () => saveDraft({
    to: senderAddress,
    subject: subject.startsWith("Re:") ? subject : `Re: ${subject}`,
    content: `\n\n--- ${T.originalMail} ---\n${T.sender}: ${mail.source}\n${T.time}: ${formatDate(mail.created_at)}\n${T.subject}: ${subject}\n\n${mail.text || ""}`,
    isHtml: false,
  });

  const handleForward = () => saveDraft({
    to: "",
    subject: subject.startsWith("Fwd:") ? subject : `Fwd: ${subject}`,
    content: `\n\n--- ${T.forwardedMail} ---\n${T.sender}: ${mail.source}\n${T.recipient}: ${mail.address}\n${T.time}: ${formatDate(mail.created_at)}\n${T.subject}: ${subject}\n\n${mail.text || ""}`,
    isHtml: false,
  });

  const handleDelete = () => {
    if (confirm(`${T.confirmDelete} #${mail.id}?`)) mutation.mutate(mail.id);
  };

  const body = showText
    ? <pre className="min-h-[560px] whitespace-pre-wrap p-6 text-sm leading-7 text-slate-900 dark:text-slate-100">{mail.text || T.noText}</pre>
    : <ShadowMailContent html={mailHtml} mode={displayMode} remoteImages={remoteImages} className="min-h-[620px]" />;

  return (
    <section className="h-full overflow-auto bg-slate-50/70 p-4 dark:bg-slate-950/30 lg:p-5">
      <div className="w-full space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 lg:hidden"><Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4" /> {T.back}</Button></div>
            <h2 className="line-clamp-2 text-xl font-bold tracking-tight lg:text-2xl">{subject}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{formatDate(mail.created_at)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5"><Button variant="outline" size="icon" className="h-9 w-9" disabled={!hasPrevious} onClick={onPrevious} aria-label="上一封邮件"><ChevronLeft className="h-4 w-4" /></Button><Button variant="outline" size="icon" className="h-9 w-9" disabled={!hasNext} onClick={onNext} aria-label="下一封邮件"><ChevronRight className="h-4 w-4" /></Button><Button variant="outline" size="sm" asChild><a href={emlUrl} download={`${mail.id}.eml`}><Download className="h-4 w-4" /> {T.download}</a></Button></div>
        </div>

        <Card className="border-slate-200/70 bg-white/90 p-4 shadow-sm dark:bg-slate-950/90">
          <div className="flex gap-4">
            <Avatar className="h-12 w-12"><AvatarFallback className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{getInitial(sender)}</AvatarFallback></Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0"><div className="truncate font-semibold">{sender}</div><div className="truncate text-xs text-muted-foreground">{senderAddress}</div></div>
                <Badge variant="secondary">ID #{mail.id}</Badge>
              </div>
              <div className="mt-3 truncate text-xs text-muted-foreground">{T.recipient} {mail.address || T.unknown}</div>
            </div>
          </div>
        </Card>

        <div className="sticky top-0 z-20 grid gap-2 rounded-2xl border bg-white/90 p-2 shadow-sm backdrop-blur dark:bg-slate-950/90 sm:flex sm:flex-wrap">
          <Button variant="secondary" size="sm" onClick={handleReply}><Reply className="h-4 w-4" /> {T.reply}</Button>
          <Button variant="outline" size="sm" onClick={handleForward}><Forward className="h-4 w-4" /> {T.forward}</Button>
          <Button variant="outline" size="sm" disabled={translating} onClick={async () => { setTranslating(true); try { setTranslation(await translateText(mail.text)); } finally { setTranslating(false); } }}><Languages className="h-4 w-4" /> {translating ? T.translating : T.translate}</Button>
          <Button variant="outline" size="sm" onClick={() => setFullscreen(true)}><Expand className="h-4 w-4" /> {T.fullscreen}</Button>
          <Button variant="outline" size="sm" onClick={() => setShowText((value) => !value)}>{showText ? T.showHtml : T.showText}</Button>
          <Button variant="outline" size="sm" onClick={() => setDisplayMode((value) => value === "original" ? "fit" : "original")}>{displayMode === "original" ? "适应宽度" : "原始显示"}</Button><Button variant="outline" size="sm" onClick={() => setRemoteImages((value) => value === "allow" ? "block" : "allow")}>{remoteImages === "allow" ? "阻止远程图片" : "加载远程图片"}</Button>
          <Button variant="outline" size="sm" onClick={() => setShowRaw((value) => !value)}><FileText className="h-4 w-4" /> {showRaw ? T.hideRaw : T.rawSource}</Button>
          <Button variant="destructive" size="sm" disabled={mutation.isPending} onClick={handleDelete}><Trash2 className="h-4 w-4" /> {T.delete}</Button>
        </div>

        {remoteImages === "block" && !showText && <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><div className="font-semibold">已阻止远程图片</div><div className="mt-0.5 text-xs leading-5 opacity-80">这可以减少追踪像素泄露阅读状态。确认信任发件人后再加载图片。</div></div><Button variant="outline" size="sm" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-950 dark:text-amber-200" onClick={() => setRemoteImages("allow")}>加载本封邮件图片</Button></div>}

        {!!mail.attachments?.length && <Card className="space-y-2 p-4"><div className="flex items-center gap-2 text-sm font-semibold"><Paperclip className="h-4 w-4" /> {T.attachments}</div><div className="flex flex-wrap gap-2">{mail.attachments.map((item, index) => item.url ? <Button key={`${item.filename}-${index}`} variant="outline" size="sm" asChild><a href={item.url} download={item.filename}>{item.filename || `attachment-${index + 1}`} {formatSize(item.size)}</a></Button> : <Badge key={`${item.filename}-${index}`} variant="secondary">{item.filename}</Badge>)}</div></Card>}

        {translation && <Card className="border-emerald-200 bg-emerald-50/70 p-5 text-sm leading-7 dark:border-emerald-900 dark:bg-emerald-950/30"><div className="mb-2 font-semibold text-emerald-800 dark:text-emerald-300">{T.translationResult}</div><div className="whitespace-pre-wrap text-slate-700 dark:text-slate-200">{translation}</div></Card>}

        {showRaw && <Card className="p-0"><pre className="max-h-[420px] overflow-auto whitespace-pre-wrap bg-slate-950 p-4 text-xs leading-5 text-slate-100">{mail.raw || mail.message}</pre></Card>}

        <Card className="overflow-hidden border-slate-200/70 bg-white p-0 shadow-sm dark:border-slate-800 dark:bg-white">{body}</Card>

        {fullscreen && <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-950"><div className="sticky top-0 z-10 flex shrink-0 flex-col gap-2 border-b bg-white/95 px-3 py-3 backdrop-blur dark:bg-slate-950/95 sm:flex-row sm:items-center sm:justify-between sm:px-4"><div className="min-w-0 truncate font-semibold">{subject}</div><div className="grid shrink-0 grid-cols-2 gap-2 sm:flex"><Button variant="outline" size="sm" onClick={() => setShowText((value) => !value)}>{showText ? T.showHtml : T.showText}</Button><Button variant="outline" size="sm" onClick={() => setDisplayMode((value) => value === "original" ? "fit" : "original")}>{displayMode === "original" ? "适应宽度" : "原始显示"}</Button><Button variant="outline" size="sm" onClick={() => setRemoteImages((value) => value === "allow" ? "block" : "allow")}>{remoteImages === "allow" ? "阻止远程图片" : "加载远程图片"}</Button><Button variant="outline" size="sm" onClick={() => setFullscreen(false)}><Minimize2 className="h-4 w-4" /> {T.exitFullscreen}</Button></div></div><div className="min-h-0 flex-1 overflow-auto bg-white">{showText ? <pre className="whitespace-pre-wrap p-6 text-sm leading-7 text-slate-900 dark:text-slate-100">{mail.text || T.noText}</pre> : <ShadowMailContent html={mailHtml} mode={displayMode} remoteImages={remoteImages} className="min-h-full" />}</div></div>}
      </div>
    </section>
  );
}

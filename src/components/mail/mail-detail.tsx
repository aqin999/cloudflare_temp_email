
"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Download, Expand, ExternalLink, Forward, Languages, Minimize2, MoreHorizontal, Paperclip, Reply, ShieldAlert, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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
  if (!content.trim()) throw new Error("当前邮件没有可翻译的纯文本正文。");
  const chineseChars = content.match(/[\u4e00-\u9fff]/g)?.length || 0;
  const target = chineseChars > Math.max(8, content.length * 0.08) ? "en" : "zh-CN";
  const source = target === "en" ? "zh-CN" : "en";
  const results: string[] = [];
  for (const chunk of splitText(content)) {
    const params = new URLSearchParams({ q: chunk, langpair: `${source}|${target}` });
    const res = await fetch(`https://api.mymemory.translated.net/get?${params.toString()}`, {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!res.ok) throw new Error(`翻译服务暂时不可用（HTTP ${res.status}）。`);
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (!translated || (data?.responseStatus !== undefined && Number(data.responseStatus) !== 200)) {
      throw new Error(data?.responseDetails || "翻译服务没有返回有效结果。");
    }
    results.push(translated);
  }
  return results.join("\n\n");
}

function formatSize(size?: number) {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function MailDetail({ mail, onBack, onDeleted, onCompose, onDelete, onPrevious, onNext, hasPrevious = false, hasNext = false, showBackButton = false }: { mail?: ParsedMail | null; onBack?: () => void; onDeleted?: () => void; onCompose?: (draft: ComposeDraft) => void; onDelete?: (id: number) => Promise<unknown> | unknown; onPrevious?: () => void; onNext?: () => void; hasPrevious?: boolean; hasNext?: boolean; showBackButton?: boolean }) {
  const queryClient = useQueryClient();
  const [translation, setTranslation] = useState<{ mailId: number; text: string } | null>(null);
  const [translationError, setTranslationError] = useState<{ mailId: number; message: string } | null>(null);
  const [translationDialogOpen, setTranslationDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [showText, setShowText] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [displayMode, setDisplayMode] = useState<"original" | "fit">("fit");
  const [remoteImages, setRemoteImages] = useState<"allow" | "block">("block");
  const [emlUrl, setEmlUrl] = useState("");
  const emlSource = mail ? mail.raw || mail.message || mail.text || "" : "";

  useEffect(() => {
    if (!emlSource) {
      setEmlUrl("");
      return;
    }
    const url = getDownloadEmlUrl(emlSource);
    setEmlUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [emlSource]);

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
      setDeleteDialogOpen(false);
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

  const handleTranslate = async () => {
    const mailId = mail.id;
    setTranslationDialogOpen(false);
    setTranslating(true);
    setTranslationError(null);
    try {
      setTranslation({ mailId, text: await translateText(mail.text) });
    } catch (error) {
      setTranslationError({ mailId, message: error instanceof Error ? error.message : "翻译失败，请稍后重试。" });
    } finally {
      setTranslating(false);
    }
  };

  const body = showText
    ? <pre className="min-h-[560px] whitespace-pre-wrap p-6 text-sm leading-7 text-slate-900 dark:text-slate-100">{mail.text || T.noText}</pre>
    : <ShadowMailContent html={mailHtml} mode={displayMode} remoteImages={remoteImages} className="min-h-[620px]" />;

  return (
    <section aria-label="邮件详情" className="h-full overflow-auto bg-[#f3f6fa] p-4 dark:bg-slate-950/30 lg:p-5">
      <div className="w-full space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className={`mb-2 flex items-center gap-2 ${showBackButton ? "" : "lg:hidden"}`}><Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4" /> {T.back}</Button></div>
            <h2 className="line-clamp-2 text-xl font-bold tracking-tight lg:text-2xl">{subject}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{formatDate(mail.created_at)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5"><Button variant="outline" size="icon" className="h-9 w-9" disabled={!hasPrevious} onClick={onPrevious} aria-label="上一封邮件"><ChevronLeft className="h-4 w-4" /></Button><Button variant="outline" size="icon" className="h-9 w-9" disabled={!hasNext} onClick={onNext} aria-label="下一封邮件"><ChevronRight className="h-4 w-4" /></Button>{emlUrl ? <Button variant="outline" size="sm" asChild><a href={emlUrl} download={`${mail.id}.eml`}><Download className="h-4 w-4" /> {T.download}</a></Button> : <Button variant="outline" size="sm" disabled><Download className="h-4 w-4" /> {T.download}</Button>}</div>
        </div>

        <Card className="border-slate-200/70 bg-white/90 p-4 shadow-sm dark:bg-slate-950/90">
          <div className="flex gap-4">
            <Avatar className="h-12 w-12"><AvatarFallback className="bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">{getInitial(sender)}</AvatarFallback></Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0"><div className="truncate font-semibold">{sender}</div><div className="truncate text-xs text-muted-foreground">{senderAddress}</div></div>
                <Badge variant="secondary">ID #{mail.id}</Badge>
              </div>
              <div className="mt-3 truncate text-xs text-muted-foreground">{T.recipient} {mail.address || T.unknown}</div>
            </div>
          </div>
        </Card>

        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1.5 rounded-lg border bg-white/95 p-2 shadow-sm backdrop-blur dark:bg-slate-950/95">
          <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto">
            <Button variant="secondary" size="sm" onClick={handleReply}><Reply className="h-4 w-4" /> {T.reply}</Button>
            <Button variant="outline" size="sm" onClick={handleForward}><Forward className="h-4 w-4" /> {T.forward}</Button>
            <Button variant="outline" size="sm" disabled={translating || !mail.text?.trim()} title={!mail.text?.trim() ? "当前邮件没有可翻译的纯文本正文" : undefined} onClick={() => setTranslationDialogOpen(true)}><Languages className="h-4 w-4" /> {translating ? T.translating : translation?.mailId === mail.id ? "重新翻译" : T.translate}</Button>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="sm"><SlidersHorizontal className="h-4 w-4" />显示<ChevronDown className="h-3.5 w-3.5" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuLabel>阅读显示</DropdownMenuLabel>
                <DropdownMenuCheckboxItem checked={showText} onCheckedChange={(checked) => setShowText(Boolean(checked))}>使用纯文本正文</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={displayMode === "fit"} onCheckedChange={(checked) => setDisplayMode(checked ? "fit" : "original")}>内容适应宽度</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={remoteImages === "allow"} onCheckedChange={(checked) => setRemoteImages(checked ? "allow" : "block")}>加载远程图片</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={showRaw} onCheckedChange={(checked) => setShowRaw(Boolean(checked))}>显示邮件原文</DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9" aria-label="更多邮件操作" title="更多邮件操作"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setFullscreen(true)}><Expand className="h-4 w-4" />{T.fullscreen}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={mutation.isPending} onSelect={() => { mutation.reset(); setDeleteDialogOpen(true); }} className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:text-red-300 dark:focus:bg-red-950/30 dark:focus:text-red-200"><Trash2 className="h-4 w-4" />{mutation.isPending ? "删除中..." : T.delete}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {remoteImages === "block" && !showText && <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><div className="font-semibold">已阻止远程图片</div><div className="mt-0.5 text-xs leading-5 opacity-80">这可以减少追踪像素泄露阅读状态。确认信任发件人后再加载图片。</div></div><Button variant="outline" size="sm" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-950 dark:text-amber-200" onClick={() => setRemoteImages("allow")}>加载本封邮件图片</Button></div>}

        {!!mail.attachments?.length && <Card className="space-y-2 p-4"><div className="flex items-center gap-2 text-sm font-semibold"><Paperclip className="h-4 w-4" /> {T.attachments}</div><div className="flex flex-wrap gap-2">{mail.attachments.map((item, index) => item.url ? <Button key={`${item.filename}-${index}`} variant="outline" size="sm" asChild><a href={item.url} download={item.filename}>{item.filename || `attachment-${index + 1}`} {formatSize(item.size)}</a></Button> : <Badge key={`${item.filename}-${index}`} variant="secondary">{item.filename}</Badge>)}</div></Card>}

        {translationError?.mailId === mail.id && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><div className="font-semibold">翻译失败</div><div className="mt-0.5 text-xs leading-5 opacity-85">{translationError.message}</div></div><Button variant="outline" size="sm" className="border-red-300 bg-white text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-slate-950 dark:text-red-200" onClick={() => setTranslationDialogOpen(true)}>重新确认并重试</Button></div>}

        {translation?.mailId === mail.id && <Card className="border-brand-200 bg-brand-50/70 p-5 text-sm leading-7 dark:border-brand-900 dark:bg-brand-950/30"><div className="mb-1 font-semibold text-brand-800 dark:text-brand-300">{T.translationResult}</div><div className="mb-3 text-xs leading-5 text-slate-500 dark:text-slate-400">由 MyMemory 提供，仅翻译本次确认发送的纯文本内容。</div><div className="whitespace-pre-wrap text-slate-700 dark:text-slate-200">{translation.text}</div></Card>}

        {showRaw && <Card className="p-0"><pre className="max-h-[420px] overflow-auto whitespace-pre-wrap bg-slate-950 p-4 text-xs leading-5 text-slate-100">{mail.raw || mail.message}</pre></Card>}

        <Card className="overflow-hidden border-slate-200/70 bg-white p-0 shadow-sm dark:border-slate-800 dark:bg-white">{body}</Card>

        <Dialog open={translationDialogOpen} onOpenChange={setTranslationDialogOpen}>
          <DialogContent className="max-w-md gap-4 rounded-xl p-0">
            <DialogHeader className="border-b px-5 pb-4 pt-5 pr-12 text-left">
              <DialogTitle className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-amber-600" />确认发送邮件正文</DialogTitle>
              <DialogDescription>翻译由第三方服务 MyMemory 提供。继续后，当前邮件最多 4,500 个字符的纯文本正文将发送到其服务器。</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 px-5 text-sm">
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">邮件正文可能包含验证码、账号或其他敏感信息，请确认内容适合发送。</div>
              <ul className="space-y-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                <li>仅发送纯文本正文，不发送邮箱凭据、附件或原始邮件头。</li>
                <li>授权仅对当前这次翻译生效，系统不会记住该选择。</li>
                <li><a href="https://mymemory.translated.net/doc/spec.php" target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-brand-700 underline underline-offset-4 dark:text-brand-300">查看服务说明<ExternalLink className="h-3 w-3" /></a></li>
              </ul>
            </div>
            <DialogFooter className="border-t px-5 py-4">
              <Button variant="outline" onClick={() => setTranslationDialogOpen(false)}>取消</Button>
              <Button disabled={translating} onClick={() => void handleTranslate()}><Languages className="h-4 w-4" />确认并翻译</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={deleteDialogOpen} onOpenChange={(open) => { if (!mutation.isPending) setDeleteDialogOpen(open); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{T.confirmDelete}</DialogTitle>
              <DialogDescription>邮件删除后无法恢复。确认删除“{subject}”？</DialogDescription>
            </DialogHeader>
            {mutation.isError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">{mutation.error instanceof Error ? mutation.error.message : "删除邮件失败"}</div>}
            <DialogFooter>
              <Button variant="outline" disabled={mutation.isPending} onClick={() => setDeleteDialogOpen(false)}>取消</Button>
              <Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate(mail.id)}><Trash2 className="h-4 w-4" />{mutation.isPending ? "删除中..." : "删除邮件"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {fullscreen && <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-950"><div className="sticky top-0 z-10 flex shrink-0 flex-col gap-2 border-b bg-white/95 px-3 py-3 backdrop-blur dark:bg-slate-950/95 sm:flex-row sm:items-center sm:justify-between sm:px-4"><div className="min-w-0 truncate font-semibold">{subject}</div><div className="grid shrink-0 grid-cols-2 gap-2 sm:flex"><Button variant="outline" size="sm" onClick={() => setShowText((value) => !value)}>{showText ? T.showHtml : T.showText}</Button><Button variant="outline" size="sm" onClick={() => setDisplayMode((value) => value === "original" ? "fit" : "original")}>{displayMode === "original" ? "适应宽度" : "原始显示"}</Button><Button variant="outline" size="sm" onClick={() => setRemoteImages((value) => value === "allow" ? "block" : "allow")}>{remoteImages === "allow" ? "阻止远程图片" : "加载远程图片"}</Button><Button variant="outline" size="sm" onClick={() => setFullscreen(false)}><Minimize2 className="h-4 w-4" /> {T.exitFullscreen}</Button></div></div><div className="min-h-0 flex-1 overflow-auto bg-white">{showText ? <pre className="whitespace-pre-wrap p-6 text-sm leading-7 text-slate-900 dark:text-slate-100">{mail.text || T.noText}</pre> : <ShadowMailContent html={mailHtml} mode={displayMode} remoteImages={remoteImages} className="min-h-full" />}</div></div>}
      </div>
    </section>
  );
}

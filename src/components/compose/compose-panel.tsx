"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bold, Eye, FileUp, Image, Italic, Link, List, MailCheck, Paperclip, Send, Type, Underline, X } from "lucide-react";
import { ActionToast, useActionToast } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getAttachmentPutUrl, requestSendMailAccess, sendMail } from "@/lib/api/mail";
import { sendMailByAdmin } from "@/lib/api/admin";
import { useAddressSettings, useOpenSettings } from "@/hooks/use-address";
import { useUserStore } from "@/stores/user-store";
import { getStoredHeader, getStoredToken } from "@/lib/auth/token";
import { buildMailHtmlDocument } from "@/utils/mail-html";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

type ContentMode = "text" | "html" | "rich";
type UploadedAttachment = { name: string; size: number; key?: string; url?: string; status: "local" | "uploading" | "uploaded" | "error"; progress?: number; error?: string };
type InsertDialog = { type: "link" | "image"; open: boolean; value: string };
type ValidationError = { message: string; fieldId: string };

function fileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function hasUsefulContent(content: string, mode: ContentMode) {
  if (!content.trim()) return false;
  if (mode === "text") return content.replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, "").trim().length > 0;
  const container = document.createElement("div");
  container.innerHTML = content;
  container.querySelectorAll("script,style,noscript,template").forEach((node) => node.remove());
  return Boolean(container.textContent?.trim() || container.querySelector("img,table,video,audio,svg,canvas"));
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function addAttachmentLinks(content: string, mode: ContentMode, attachments: UploadedAttachment[]) {
  const uploaded = attachments.filter((item) => item.status === "uploaded" && item.url);
  if (!uploaded.length) return content;
  if (mode === "text") return `${content}\n\n附件链接：\n${uploaded.map((item) => `- ${item.name}: ${item.url}`).join("\n")}`;
  const links = `<hr><p><strong>附件链接：</strong></p><ul>${uploaded.map((item) => `<li><a href="${item.url}" target="_blank" rel="noreferrer noopener">${escapeHtml(item.name)}</a> <span style="color:#64748b">${fileSize(item.size)}</span></li>`).join("")}</ul>`;
  return `${content}${links}`;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function uploadWithProgress(url: string, file: File, onProgress: (progress: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`上传失败：${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error("网络错误，附件上传失败"));
    xhr.onabort = () => reject(new Error("附件上传已取消"));
    xhr.send(file);
  });
}

function SendFailureDiagnostic({ message, isAdminMode }: { message: string; isAdminMode: boolean }) {
  const checks = isAdminMode
    ? ["确认管理员发件邮箱已通过 Resend/SMTP/域名验证。", "确认 Worker 已配置 SEND_MAIL、SMTP 或 Resend 相关变量。", "如果后台提示成功但实际未收到，请检查 Worker 日志和邮件服务商退信。"]
    : ["确认当前邮箱有发信权限和剩余额度。", "确认收件邮箱格式正确，主题和正文不为空。", "如果带附件，请确认 S3/R2 上传成功并生成可访问链接。"];
  return <Alert variant="destructive" className="border-red-200 bg-red-50/90 dark:border-red-900 dark:bg-red-950/30"><AlertTitle>发送失败诊断</AlertTitle><AlertDescription><div className="space-y-2"><div className="break-all">错误信息：{message}</div><ul className="list-disc space-y-1 pl-5">{checks.map((item) => <li key={item}>{item}</li>)}</ul></div></AlertDescription></Alert>;
}

export function ComposePanel() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const editorRef = useRef<HTMLDivElement | null>(null);
  const address = useUserStore((state) => state.address);
  const [hasToken, setHasToken] = useState(false);
  const { data: openSettings } = useOpenSettings();
  const { data: addressSettings, refetch: refetchAddressSettings } = useAddressSettings(hasToken);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminFromMail, setAdminFromMail] = useState("");
  const activeAddress = isAdminMode ? adminFromMail : (addressSettings?.address || address);
  const [fromName, setFromName] = useState("");
  const [toName, setToName] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [mode, setMode] = useState<ContentMode>("text");
  const [preview, setPreview] = useState(false);
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [insertDialog, setInsertDialog] = useState<InsertDialog>({ type: "link", open: false, value: "" });
  const { toast, showToast, dismissToast } = useActionToast();

  useEffect(() => {
    setHasToken(Boolean(getStoredToken()));
    setIsAdminMode(Boolean(getStoredHeader("admin")));
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem("compose-draft");
    if (!raw) return;
    try {
      const draft = JSON.parse(raw) as { to?: string; subject?: string; content?: string; isHtml?: boolean };
      setTo(draft.to || "");
      setSubject(draft.subject || "");
      setContent(draft.content || "");
      setMode(draft.isHtml ? "html" : "text");
    } catch {
      // ignore broken local draft
    } finally {
      localStorage.removeItem("compose-draft");
    }
  }, []);

  useEffect(() => {
    if (mode === "rich" && editorRef.current && editorRef.current.innerHTML !== content) editorRef.current.innerHTML = content;
  }, [mode, content]);

  const canUploadAttachment = Boolean(openSettings?.isS3Enabled);
  const htmlContent = useMemo(() => mode === "text" ? `<pre style="white-space:pre-wrap;font:14px/1.7 system-ui,sans-serif">${escapeHtml(content)}</pre>` : content, [content, mode]);

  const clearForm = () => { setToName(""); setTo(""); setSubject(""); setContent(""); setAttachments([]); setPreview(false); };

  const mutation = useMutation({
    mutationFn: async () => {
      const finalContent = addAttachmentLinks(content, mode, attachments);
      const payload = { from_name: fromName, to_mail: to.trim(), to_name: toName, subject: subject.trim(), content: finalContent, is_html: mode !== "text" };
      if (isAdminMode) return sendMailByAdmin({ ...payload, from_mail: adminFromMail.trim() });
      return sendMail(payload);
    },
    onSuccess: () => {
      clearForm();
      showToast("发送成功，邮件已写入发件箱", "success");
      queryClient.invalidateQueries({ queryKey: ["sendbox"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "sendbox"] });
      if (!isAdminMode) void refetchAddressSettings();
    },
    onError: (error) => showToast(error instanceof Error ? `发送失败：${error.message}` : "发送失败", "error", 3600),
  });

  const access = useMutation({
    mutationFn: requestSendMailAccess,
    onSuccess: async () => { showToast("已提交发信权限申请", "success"); await refetchAddressSettings(); },
    onError: (error) => showToast(error instanceof Error ? `申请失败：${error.message}` : "申请失败", "error", 3200),
  });

  const runFormat = (command: string, value?: string) => {
    if (mode !== "rich") setMode("rich");
    requestAnimationFrame(() => {
      editorRef.current?.focus();
      document.execCommand(command, false, value);
      setContent(editorRef.current?.innerHTML || "");
    });
  };

  const openInsertDialog = (type: "link" | "image") => {
    setMode("rich");
    setInsertDialog({ type, open: true, value: "" });
  };
  const confirmInsert = () => {
    const value = insertDialog.value.trim();
    if (!value) return;
    runFormat(insertDialog.type === "link" ? "createLink" : "insertImage", value);
    setInsertDialog((prev) => ({ ...prev, open: false, value: "" }));
  };

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    const nextItems: UploadedAttachment[] = files.map((file) => ({ name: file.name, size: file.size, status: canUploadAttachment ? "uploading" : "local", progress: canUploadAttachment ? 0 : undefined }));
    setAttachments((prev) => [...prev, ...nextItems]);
    if (!canUploadAttachment) {
      showToast("当前未启用附件接口，所选文件不会随邮件发送", "info", 4200);
      return;
    }
    let uploadedCount = 0;
    let failedCount = 0;
    for (const file of files) {
      const key = `${Date.now()}-${file.name.replace(/[\\/]/g, "_")}`;
      try {
        const { url } = await getAttachmentPutUrl(key);
        await uploadWithProgress(url, file, (progress) => setAttachments((prev) => prev.map((item) => item.name === file.name && item.size === file.size && item.status === "uploading" ? { ...item, progress } : item)));
        const publicHint = url.split("?")[0];
        setAttachments((prev) => prev.map((item) => item.name === file.name && item.size === file.size && item.status === "uploading" ? { ...item, key, url: publicHint, status: "uploaded", progress: 100 } : item));
        uploadedCount += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setAttachments((prev) => prev.map((item) => item.name === file.name && item.size === file.size && item.status === "uploading" ? { ...item, status: "error", error: message } : item));
        failedCount += 1;
      }
    }
    if (failedCount > 0) {
      const successSummary = uploadedCount > 0 ? `，${uploadedCount} 个已完成` : "";
      showToast(`${failedCount} 个附件上传失败${successSummary}`, "error", 3600);
    } else {
      showToast(uploadedCount === 1 ? "附件上传完成" : `${uploadedCount} 个附件上传完成`, "success");
    }
  };

  const validateForm = (): ValidationError | null => {
    if (!activeAddress.trim()) return { message: isAdminMode ? "请输入管理员发件邮箱。" : "请先创建或恢复邮箱地址。", fieldId: isAdminMode ? "compose-admin-from" : "compose-from-address" };
    if (isAdminMode && !emailPattern.test(activeAddress.trim())) return { message: "请输入有效的管理员发件邮箱。", fieldId: "compose-admin-from" };
    if (!to.trim()) return { message: "请输入收件人邮箱。", fieldId: "compose-to" };
    if (!emailPattern.test(to.trim())) return { message: "请输入有效的收件人邮箱。", fieldId: "compose-to" };
    if (!subject.trim()) return { message: "请输入邮件主题。", fieldId: "compose-subject" };
    if (!hasUsefulContent(content, mode)) return { message: "请输入邮件内容。", fieldId: "compose-content" };
    return null;
  };
  const focusField = (fieldId: string) => {
    requestAnimationFrame(() => document.getElementById(fieldId)?.focus());
  };
  const submit = () => {
    mutation.reset();
    const error = validateForm();
    if (error) {
      showToast(error.message, "error", 3200);
      focusField(error.fieldId);
      return;
    }
    setConfirmOpen(true);
  };
  const confirmSend = () => { setConfirmOpen(false); mutation.mutate(); };

  return (
    <><ActionToast toast={toast} onDismiss={dismissToast} /><Card className="mx-auto max-w-5xl overflow-hidden pb-20 sm:pb-0">
      <CardHeader className="border-b bg-white/70 dark:bg-slate-950/70">
        <div className="mb-2"><Button variant="ghost" size="sm" onClick={() => router.back()}><ArrowLeft className="h-4 w-4" /> 返回</Button></div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>写邮件</CardTitle>
            <CardDescription>{isAdminMode ? "管理员模式：可手动输入发件邮箱。" : "支持纯文本、HTML、轻量富文本。"}</CardDescription>
          </div>
          <div className="hidden gap-2 sm:flex">{!isAdminMode && <Button variant="outline" disabled={access.isPending} onClick={() => access.mutate()}>申请发信权限</Button>}<Button disabled={mutation.isPending} onClick={submit}><Send className="h-4 w-4" /> {mutation.isPending ? "发送中" : "发送"}</Button></div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <Alert variant={activeAddress ? "success" : "warning"}><AlertTitle>当前发件邮箱</AlertTitle><AlertDescription><div className="mt-1 flex flex-wrap items-center gap-2"><span className="break-all">{activeAddress || (isAdminMode ? "请输入发件邮箱" : "未登录邮箱")}</span>{!isAdminMode && typeof addressSettings?.send_balance === "number" && <Badge variant="secondary">余额 {addressSettings.send_balance}</Badge>}{isAdminMode && <Badge variant="secondary">管理员发送</Badge>}{!activeAddress && !isAdminMode && <Button size="sm" variant="outline" onClick={() => router.push("/addresses")}>创建或恢复邮箱</Button>}</div></AlertDescription></Alert>
        <div className="grid gap-3 sm:grid-cols-[220px_minmax(0,1fr)]"><Input aria-label="发件人名称" value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="发件人名称，可选" />{isAdminMode ? <Input id="compose-admin-from" aria-label="管理员发件邮箱" value={adminFromMail} onChange={(e) => setAdminFromMail(e.target.value)} placeholder="手动输入发件邮箱，例如 sender@example.com" type="email" /> : <Input id="compose-from-address" aria-label="当前发件邮箱" value={activeAddress || ""} readOnly placeholder="当前发件邮箱" />}</div>
        <div className="grid gap-3 sm:grid-cols-[220px_minmax(0,1fr)]"><Input aria-label="收件人名称" value={toName} onChange={(e) => setToName(e.target.value)} placeholder="收件人名称，可选" /><Input id="compose-to" aria-label="收件人邮箱" value={to} onChange={(e) => setTo(e.target.value)} placeholder="收件人邮箱" type="email" /></div>
        <Input id="compose-subject" aria-label="邮件主题" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="邮件主题" />

        <div role="group" aria-label="正文格式与编辑工具" className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-2 dark:bg-slate-950">
          {(["text", "html", "rich"] as ContentMode[]).map((item) => <Button key={item} size="sm" variant={mode === item ? "default" : "outline"} onClick={() => { setMode(item); setPreview(false); }}>{item === "text" ? "纯文本" : item === "html" ? "HTML" : "富文本"}</Button>)}
          <span className="mx-1 h-6 w-px bg-border" />
          <Button size="sm" variant="ghost" title="加粗" aria-label="加粗" disabled={mode !== "rich"} onClick={() => runFormat("bold")}><Bold className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" title="斜体" aria-label="斜体" disabled={mode !== "rich"} onClick={() => runFormat("italic")}><Italic className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" title="下划线" aria-label="下划线" disabled={mode !== "rich"} onClick={() => runFormat("underline")}><Underline className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" title="项目列表" aria-label="项目列表" disabled={mode !== "rich"} onClick={() => runFormat("insertUnorderedList")}><List className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" title="插入链接" aria-label="插入链接" disabled={mode !== "rich"} onClick={() => openInsertDialog("link")}><Link className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" title="插入图片" aria-label="插入图片" disabled={mode !== "rich"} onClick={() => openInsertDialog("image")}><Image className="h-4 w-4" /></Button>
          <Button size="sm" variant="outline" className="ml-auto" onClick={() => setPreview((v) => !v)}><Eye className="h-4 w-4" /> {preview ? "继续编辑" : "预览"}</Button>
        </div>

        {preview ? <div className="min-h-[320px] overflow-auto rounded-lg border bg-white dark:bg-white"><iframe title="邮件预览" srcDoc={buildMailHtmlDocument(htmlContent, { fitWidth: true })} sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" className="h-[420px] w-full border-0 bg-white sm:h-[520px]" /></div> : mode === "rich" ? <div id="compose-content" ref={editorRef} role="textbox" aria-label="邮件正文编辑器" aria-multiline="true" contentEditable suppressContentEditableWarning onInput={(e) => setContent(e.currentTarget.innerHTML)} className="min-h-[280px] rounded-lg border bg-white p-4 text-sm leading-7 outline-none focus:ring-1 focus:ring-brand-500 dark:bg-white dark:text-slate-900 sm:min-h-[360px]" /> : <Textarea id="compose-content" aria-label="邮件正文" value={content} onChange={(e) => setContent(e.target.value)} placeholder={mode === "html" ? "输入 HTML 内容" : "输入纯文本内容"} className="min-h-[280px] font-mono leading-7 sm:min-h-[360px]" />}

        <div className="rounded-xl border bg-slate-50 p-3 text-sm dark:bg-slate-900/50">
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="font-medium"><Paperclip className="mr-1 inline h-4 w-4" />附件</div><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-medium shadow-sm dark:bg-slate-950"><FileUp className="h-4 w-4" />选择文件<input className="hidden" type="file" multiple onChange={(event) => { void uploadFiles(Array.from(event.target.files || [])); event.currentTarget.value = ""; }} /></label></div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">现有 Worker 发信 JSON 接口不支持真正 MIME 附件；如果已启用 S3/R2，本页面会上传文件并把下载链接追加到邮件正文。</p>
          {!!attachments.length && <div className="mt-3 grid gap-2">{attachments.map((file, index) => <div key={`${file.name}-${file.size}-${index}`} className={cn("rounded-lg border bg-white p-3 text-xs shadow-sm dark:bg-slate-950", file.status === "error" && "border-red-200 text-red-600", file.status === "uploaded" && "border-emerald-200 text-emerald-700")}><div className="flex items-center gap-2"><Type className="h-3.5 w-3.5" /><div className="min-w-0 flex-1 truncate">{file.name} · {fileSize(file.size)}</div><Badge variant={file.status === "uploaded" ? "default" : file.status === "error" ? "destructive" : "secondary"}>{file.status === "uploading" ? `上传中 ${file.progress ?? 0}%` : file.status === "uploaded" ? "已上传" : file.status === "error" ? "上传失败" : "本地待发送"}</Badge><button type="button" aria-label={`移除附件 ${file.name}`} title="移除附件" className="rounded-md p-1 text-muted-foreground hover:bg-slate-100 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800" onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== index))}><X className="h-3.5 w-3.5" /></button></div>{file.status === "uploading" && <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${file.progress ?? 0}%` }} /></div>}{file.status === "error" && <div className="mt-2 rounded-lg bg-red-50 p-2 text-red-700 dark:bg-red-950/30 dark:text-red-300">{file.error}</div>}</div>)}</div>}
        </div>

        {mutation.isError && <SendFailureDiagnostic message={mutation.error instanceof Error ? mutation.error.message : "未知错误"} isAdminMode={isAdminMode} />}
        {mutation.isSuccess && <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300"><MailCheck className="h-4 w-4" /> 邮件已发送并写入发件箱</div><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => router.push("/send")}><MailCheck className="h-4 w-4" /> 查看发件箱</Button><Button size="sm" variant="outline" onClick={() => mutation.reset()}>继续写邮件</Button></div></div>}
      </CardContent>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 p-3 shadow-2xl backdrop-blur dark:bg-slate-950/95 sm:hidden"><div className="flex gap-2">{!isAdminMode && <Button variant="outline" className="flex-1" disabled={access.isPending} onClick={() => access.mutate()}>申请权限</Button>}<Button className="flex-1" disabled={mutation.isPending} onClick={submit}><Send className="h-4 w-4" /> {mutation.isPending ? "发送中" : "发送"}</Button></div></div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}><DialogContent><DialogHeader><DialogTitle>确认发送邮件</DialogTitle><DialogDescription>请确认发件人、收件人和主题无误，发送后将写入发件箱。</DialogDescription></DialogHeader><div className="space-y-2 rounded-lg border bg-slate-50 p-3 text-sm dark:bg-slate-900/50"><div><span className="text-muted-foreground">发件邮箱：</span>{activeAddress || "-"}</div><div><span className="text-muted-foreground">收件邮箱：</span>{to || "-"}</div><div><span className="text-muted-foreground">主题：</span>{subject || "-"}</div></div><DialogFooter><Button variant="outline" onClick={() => setConfirmOpen(false)}>取消</Button><Button disabled={mutation.isPending} onClick={confirmSend}><Send className="h-4 w-4" /> 确认发送</Button></DialogFooter></DialogContent></Dialog>
      <Dialog open={insertDialog.open} onOpenChange={(open) => setInsertDialog((prev) => ({ ...prev, open }))}><DialogContent><DialogHeader><DialogTitle>{insertDialog.type === "link" ? "插入链接" : "插入图片"}</DialogTitle><DialogDescription>{insertDialog.type === "link" ? "输入完整链接地址，确认后会插入到富文本内容中。" : "输入图片 URL，确认后会插入到富文本内容中。"}</DialogDescription></DialogHeader><Input autoFocus value={insertDialog.value} onChange={(event) => setInsertDialog((prev) => ({ ...prev, value: event.target.value }))} placeholder="https://example.com" /><DialogFooter><Button variant="outline" onClick={() => setInsertDialog((prev) => ({ ...prev, open: false, value: "" }))}>取消</Button><Button disabled={!insertDialog.value.trim()} onClick={confirmInsert}>插入</Button></DialogFooter></DialogContent></Dialog>
    </Card></>
  );
}

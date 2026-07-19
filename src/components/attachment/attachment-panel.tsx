"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, RefreshCw, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ActionToast, useActionToast } from "@/components/common/feedback";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteAttachmentObject, getAttachmentGetUrl, getAttachmentPutUrl, listAttachments } from "@/lib/api/mail";
import { useOpenSettings } from "@/hooks/use-address";

function cleanName(name: string) {
  return name.replace(/[\\/]/g, "_");
}

export function AttachmentPanel() {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [prefix, setPrefix] = useState("");
  const [pendingDeleteKey, setPendingDeleteKey] = useState<string | null>(null);
  const { toast, showToast, dismissToast } = useActionToast();
  const { data: openSettings } = useOpenSettings();
  const enabled = Boolean(openSettings?.isS3Enabled);
  const files = useQuery({ queryKey: ["attachments"], queryFn: listAttachments, enabled, retry: false });
  const results = files.data?.results || [];

  const upload = useMutation({
    mutationFn: async (selected: File[]) => {
      if (!selected.length) return 0;
      for (const file of selected) {
        const key = `${prefix.trim() ? `${cleanName(prefix.trim())}/` : ""}${Date.now()}-${cleanName(file.name)}`;
        const { url } = await getAttachmentPutUrl(key);
        const res = await fetch(url, { method: "PUT", body: file });
        if (!res.ok) throw new Error(`${file.name} 上传失败：${res.status}`);
      }
      return selected.length;
    },
    onSuccess: async (count) => {
      if (count > 0) showToast(count === 1 ? "附件上传完成" : `${count} 个附件上传完成`, "success");
      await queryClient.invalidateQueries({ queryKey: ["attachments"] });
    },
    onError: (error) => showToast(error instanceof Error ? error.message : "上传失败", "error", 3200),
  });

  const remove = useMutation({
    mutationFn: deleteAttachmentObject,
    onSuccess: async () => {
      setPendingDeleteKey(null);
      showToast("附件已删除", "success");
      await queryClient.invalidateQueries({ queryKey: ["attachments"] });
    },
    onError: (error) => showToast(error instanceof Error ? error.message : "删除失败", "error", 3200),
  });

  const download = async (key: string) => {
    try {
      const { url } = await getAttachmentGetUrl(key);
      window.open(url, "_blank", "noopener,noreferrer");
      showToast("已打开附件下载链接", "info");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "获取下载链接失败", "error", 3200);
    }
  };

  const refreshFiles = async () => {
    const result = await files.refetch();
    if (result.isError) {
      showToast(result.error instanceof Error ? result.error.message : "刷新附件列表失败", "error", 3200);
      return;
    }
    showToast("附件列表已刷新", "success");
  };

  return (
    <><ActionToast toast={toast} onDismiss={dismissToast} /><div className="mx-auto max-w-6xl space-y-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>S3/R2 附件管理</CardTitle>
              <CardDescription>复用旧版 `/api/attachment/*` 接口，管理当前邮箱目录下的对象。</CardDescription>
            </div>
            <div className="flex gap-2"><Button variant="outline" onClick={() => void refreshFiles()} disabled={!enabled || files.isFetching}><RefreshCw className={files.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> 刷新</Button><Button disabled={!enabled || upload.isPending} onClick={() => inputRef.current?.click()}><FileUp className="h-4 w-4" /> {upload.isPending ? "上传中" : "上传"}</Button></div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!enabled && <Alert variant="warning"><AlertTitle>附件管理未启用</AlertTitle><AlertDescription>当前 Worker 未启用 S3/R2 附件配置，无法使用附件管理。请检查 S3_ENDPOINT / S3_BUCKET 等环境变量。</AlertDescription></Alert>}
          <div className="grid gap-3 sm:grid-cols-[260px_minmax(0,1fr)]"><Input aria-label="上传目录前缀" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="上传目录前缀，可选" /><div className="flex items-center text-xs text-muted-foreground">留空则上传到当前邮箱根目录；填写如 invoices 会上传到 invoices/。</div></div>
          <input ref={inputRef} hidden type="file" multiple onChange={(event) => { upload.mutate(Array.from(event.target.files || [])); event.currentTarget.value = ""; }} />
          {files.error && <Alert variant="destructive"><AlertTitle>加载失败</AlertTitle><AlertDescription>{files.error.message}</AlertDescription></Alert>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>附件列表</CardTitle><CardDescription>列表来自 `/api/attachment/list`。</CardDescription></CardHeader>
        <CardContent>
          <div className="hidden overflow-hidden rounded-lg border bg-white dark:bg-slate-950 md:block">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-900"><TableRow><TableHead>Key</TableHead><TableHead className="w-28">类型</TableHead><TableHead className="w-48">操作</TableHead></TableRow></TableHeader>
              <TableBody>{results.map((row) => <TableRow key={row.key}><TableCell className="break-all font-medium">{row.key}</TableCell><TableCell><Badge variant="secondary">Object</Badge></TableCell><TableCell><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => void download(row.key)}><Download className="h-4 w-4" /> 下载</Button><Button size="sm" variant="destructive" disabled={remove.isPending} onClick={() => setPendingDeleteKey(row.key)}><Trash2 className="h-4 w-4" /> 删除</Button></div></TableCell></TableRow>)}</TableBody>
            </Table>
          </div>
          {!!results.length && <div className="divide-y overflow-hidden rounded-lg border bg-white dark:bg-slate-950 md:hidden">{results.map((row) => <div key={row.key} className="space-y-3 p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0 break-all text-sm font-medium leading-5">{row.key}</div><Badge variant="secondary" className="shrink-0">Object</Badge></div><div className="flex gap-2"><Button className="flex-1" size="sm" variant="outline" onClick={() => void download(row.key)}><Download className="h-4 w-4" /> 下载</Button><Button className="flex-1" size="sm" variant="destructive" disabled={remove.isPending} onClick={() => setPendingDeleteKey(row.key)}><Trash2 className="h-4 w-4" /> 删除</Button></div></div>)}</div>}
          {files.isLoading && <div className="rounded-lg border p-6 text-sm text-muted-foreground">加载中...</div>}
          {enabled && !files.isLoading && !results.length && <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground"><FileUp className="mx-auto mb-2 h-8 w-8 text-slate-300" />暂无附件，点击上方上传按钮添加文件。</div>}
        </CardContent>
      </Card>
    </div>

      <Dialog open={pendingDeleteKey !== null} onOpenChange={(open) => { if (!open && !remove.isPending) setPendingDeleteKey(null); }}><DialogContent><DialogHeader><DialogTitle>删除附件</DialogTitle><DialogDescription>附件删除后无法恢复，请确认要删除以下对象。</DialogDescription></DialogHeader><div className="break-all rounded-lg border bg-slate-50 p-3 font-mono text-xs leading-5 dark:bg-slate-900/50">{pendingDeleteKey}</div><DialogFooter><Button variant="outline" disabled={remove.isPending} onClick={() => setPendingDeleteKey(null)}>取消</Button><Button variant="destructive" disabled={!pendingDeleteKey || remove.isPending} onClick={() => pendingDeleteKey && remove.mutate(pendingDeleteKey)}><Trash2 className="h-4 w-4" /> {remove.isPending ? "删除中" : "确认删除"}</Button></DialogFooter></DialogContent></Dialog>
    </>
  );
}

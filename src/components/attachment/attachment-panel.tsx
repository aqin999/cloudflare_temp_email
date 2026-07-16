"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, RefreshCw, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  const [notice, setNotice] = useState("");
  const { data: openSettings } = useOpenSettings();
  const enabled = Boolean(openSettings?.isS3Enabled);
  const files = useQuery({ queryKey: ["attachments"], queryFn: listAttachments, enabled, retry: false });

  const upload = useMutation({
    mutationFn: async (selected: File[]) => {
      if (!selected.length) return;
      for (const file of selected) {
        const key = `${prefix.trim() ? `${cleanName(prefix.trim())}/` : ""}${Date.now()}-${cleanName(file.name)}`;
        const { url } = await getAttachmentPutUrl(key);
        const res = await fetch(url, { method: "PUT", body: file });
        if (!res.ok) throw new Error(`${file.name} 上传失败：${res.status}`);
      }
    },
    onSuccess: async () => {
      setNotice("上传完成。");
      await queryClient.invalidateQueries({ queryKey: ["attachments"] });
    },
    onError: (error) => setNotice(error instanceof Error ? error.message : "上传失败"),
  });

  const remove = useMutation({
    mutationFn: deleteAttachmentObject,
    onSuccess: async () => {
      setNotice("已删除附件。");
      await queryClient.invalidateQueries({ queryKey: ["attachments"] });
    },
    onError: (error) => setNotice(error instanceof Error ? error.message : "删除失败"),
  });

  const download = async (key: string) => {
    try {
      const { url } = await getAttachmentGetUrl(key);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "获取下载链接失败");
    }
  };

  const noticeVariant = /失败|错误/.test(notice) ? "destructive" : "success";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>S3/R2 附件管理</CardTitle>
              <CardDescription>复用旧版 `/api/attachment/*` 接口，管理当前邮箱目录下的对象。</CardDescription>
            </div>
            <div className="flex gap-2"><Button variant="outline" onClick={() => files.refetch()} disabled={!enabled || files.isFetching}><RefreshCw className={files.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> 刷新</Button><Button disabled={!enabled || upload.isPending} onClick={() => inputRef.current?.click()}><FileUp className="h-4 w-4" /> 上传</Button></div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!enabled && <Alert variant="warning"><AlertTitle>附件管理未启用</AlertTitle><AlertDescription>当前 Worker 未启用 S3/R2 附件配置，无法使用附件管理。请检查 S3_ENDPOINT / S3_BUCKET 等环境变量。</AlertDescription></Alert>}
          <div className="grid gap-3 sm:grid-cols-[260px_minmax(0,1fr)]"><Input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="上传目录前缀，可选" /><div className="flex items-center text-xs text-muted-foreground">留空则上传到当前邮箱根目录；填写如 invoices 会上传到 invoices/。</div></div>
          <input ref={inputRef} hidden type="file" multiple onChange={(event) => { void upload.mutateAsync(Array.from(event.target.files || [])); event.currentTarget.value = ""; }} />
          {notice && <Alert variant={noticeVariant}><AlertDescription>{notice}</AlertDescription></Alert>}
          {files.error && <Alert variant="destructive"><AlertTitle>加载失败</AlertTitle><AlertDescription>{files.error.message}</AlertDescription></Alert>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>附件列表</CardTitle><CardDescription>列表来自 `/api/attachment/list`。</CardDescription></CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border bg-white dark:bg-slate-950">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-900"><TableRow><TableHead>Key</TableHead><TableHead className="w-28">类型</TableHead><TableHead className="w-48">操作</TableHead></TableRow></TableHeader>
              <TableBody>{files.data?.results?.map((row) => <TableRow key={row.key}><TableCell className="break-all font-medium">{row.key}</TableCell><TableCell><Badge variant="secondary">Object</Badge></TableCell><TableCell><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => download(row.key)}><Download className="h-4 w-4" /> 下载</Button><Button size="sm" variant="destructive" onClick={() => confirm(`删除附件 ${row.key}?`) && remove.mutate(row.key)}><Trash2 className="h-4 w-4" /> 删除</Button></div></TableCell></TableRow>)}</TableBody>
            </Table>
            {files.isLoading && <div className="p-6 text-sm text-muted-foreground">加载中...</div>}
            {enabled && !files.isLoading && !files.data?.results?.length && <div className="p-8 text-center text-sm text-muted-foreground"><FileUp className="mx-auto mb-2 h-8 w-8 text-slate-300" />暂无附件，点击上方上传按钮添加文件。</div>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

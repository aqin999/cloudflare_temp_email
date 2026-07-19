"use client";

import { FormEvent, useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function AdminAuthDialog({
  open,
  onOpenChange,
  onSubmit,
  title = "管理员登录",
  description = "请输入管理员密码进入后台。",
  submitLabel = "进入管理后台",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (password: string) => void | Promise<void>;
  title?: string;
  description?: string;
  submitLabel?: string;
}) {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setError("");
    setSubmitting(false);
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = password.trim();
    if (!value || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(value);
      onOpenChange(false);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "管理员登录失败，请检查密码后重试。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden rounded-lg border-slate-200 bg-white p-0 text-slate-950 shadow-xl dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 sm:max-w-[440px]">
        <div className="border-b bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/45">
          <div className="grid size-11 place-items-center rounded-lg bg-brand-600 text-white shadow-sm">
            <ShieldCheck className="size-5" />
          </div>
          <DialogHeader className="mt-5 text-left">
            <DialogTitle className="text-xl text-slate-950 dark:text-slate-50">{title}</DialogTitle>
            <DialogDescription className="max-w-sm leading-6 text-muted-foreground">{description}</DialogDescription>
          </DialogHeader>
        </div>
        <form className="flex flex-col gap-4 bg-white p-6 text-slate-950 dark:bg-slate-950 dark:text-slate-50" onSubmit={submit}>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">管理员密码</span>
            <Input autoFocus type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="请输入管理员密码" autoComplete="current-password" className="h-10" />
          </label>
          {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button type="submit" className="bg-brand-600 text-white hover:bg-brand-700" disabled={!password.trim() || submitting}><KeyRound className="h-4 w-4" /> {submitting ? "正在进入..." : submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

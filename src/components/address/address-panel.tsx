"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Eye, EyeOff, Inbox, KeyRound, LogOut, MailPlus, PenLine, RotateCcw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ActionToast, useActionToast } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAddressSettings, useCreateAddress, useOpenSettings } from "@/hooks/use-address";
import { clearStoredToken, getStoredToken, setStoredToken } from "@/lib/auth/token";
import { useUserStore } from "@/stores/user-store";

export function AddressPanel() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [credential, setCredential] = useState("");
  const [hasStoredCredential, setHasStoredCredential] = useState(false);
  const { data: openSettings } = useOpenSettings();
  const { data: addressSettings, error, isFetching, refetch } = useAddressSettings(hasStoredCredential);
  const mutation = useCreateAddress();
  const address = useUserStore((state) => state.address);
  const setAddressSession = useUserStore((state) => state.setAddressSession);
  const clearAddressSession = useUserStore((state) => state.clearAddressSession);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [copied, setCopied] = useState(false);
  const [showCredential, setShowCredential] = useState(false);
  const { toast, showToast, dismissToast } = useActionToast();
  const domains = useMemo(() => openSettings?.domains || [], [openSettings?.domains]);
  const activeDomain = domain || domains[0] || "";
  const currentAddress = addressSettings?.address || address;
  const currentDomain = currentAddress?.split("@").at(-1) || "";

  useEffect(() => {
    const storedCredential = getStoredToken();
    if (storedCredential) {
      setCredential(storedCredential);
      setHasStoredCredential(true);
    }
  }, []);
  useEffect(() => { if (addressSettings?.address) setAddressSession(addressSettings.address, getStoredToken()); }, [addressSettings?.address, setAddressSession]);
  useEffect(() => {
    if (error) showToast(`邮箱凭据不可用：${error.message}`, "error", 3600);
  }, [error, showToast]);
  const domainOptions = useMemo(() => domains.map((item, index) => ({ label: openSettings?.domainLabels?.[index] || item, value: item })), [domains, openSettings?.domainLabels]);
  const notifyTokenChanged = () => {
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new Event("mailbox-token-changed"));
  };
  const restoreCredential = async () => {
    const value = credential.trim();
    if (!value) return;
    try {
      setStoredToken(value);
      setHasStoredCredential(true);
      notifyTokenChanged();
      const result = await refetch();
      if (result.error) {
        clearStoredToken();
        clearAddressSession();
        setHasStoredCredential(false);
        notifyTokenChanged();
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["mails"] });
      await queryClient.invalidateQueries({ queryKey: ["sendbox"] });
      showToast("邮箱凭据已恢复并验证", "success");
    } catch (restoreError) {
      clearStoredToken();
      clearAddressSession();
      setHasStoredCredential(false);
      notifyTokenChanged();
      showToast(restoreError instanceof Error ? `恢复失败：${restoreError.message}` : "恢复邮箱凭据失败", "error", 3600);
    }
  };
  const logout = async () => {
    clearStoredToken();
    clearAddressSession();
    setCredential("");
    setHasStoredCredential(false);
    notifyTokenChanged();
    await queryClient.removeQueries({ queryKey: ["address-settings"] });
    await queryClient.removeQueries({ queryKey: ["mails"] });
    await queryClient.removeQueries({ queryKey: ["sendbox"] });
    showToast("已退出当前邮箱", "info");
  };

  const copyAddress = async () => {
    if (!currentAddress) return;
    try {
      await navigator.clipboard.writeText(currentAddress);
      setCopied(true);
      showToast("邮箱地址已复制", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      showToast("复制失败，请手动选择邮箱地址", "error", 3200);
    }
  };

  return (
    <><ActionToast toast={toast} onDismiss={dismissToast} /><div className="mx-auto max-w-5xl space-y-5">
      <section className="overflow-hidden rounded-xl border bg-white shadow-sm dark:bg-slate-950">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-muted-foreground">当前邮箱地址</div>
            <div className="mt-1 break-all font-mono text-lg font-bold">{currentAddress || "尚未创建或恢复邮箱"}</div>
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <span className={currentAddress ? "h-2 w-2 rounded-full bg-emerald-500" : "h-2 w-2 rounded-full bg-slate-300"} />
              {currentAddress ? "邮箱凭据有效，可开始收信" : "创建邮箱后会自动保存到当前设备"}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="rounded-lg" disabled={!currentAddress} onClick={() => void copyAddress()}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? "已复制" : "复制地址"}
            </Button>
            <Button variant="outline" className="rounded-lg" disabled={!currentAddress} onClick={() => router.push("/compose")}><PenLine className="h-4 w-4" />写邮件</Button>
            <Button className="rounded-lg" disabled={!currentAddress} onClick={() => router.push("/inbox")}><Inbox className="h-4 w-4" />打开收件箱</Button>
          </div>
        </div>
        <dl className="grid grid-cols-3 border-t bg-slate-50/80 text-sm dark:bg-slate-900/35">
          <div className="min-w-0 border-r px-4 py-3">
            <dt className="text-xs text-muted-foreground">连接状态</dt>
            <dd className="mt-1 truncate font-semibold">{currentAddress ? "已连接" : "未连接"}</dd>
          </div>
          <div className="min-w-0 border-r px-4 py-3">
            <dt className="text-xs text-muted-foreground">邮箱域名</dt>
            <dd className="mt-1 truncate font-mono font-semibold">{currentDomain ? `@${currentDomain}` : "待创建"}</dd>
          </div>
          <div className="min-w-0 px-4 py-3">
            <dt className="text-xs text-muted-foreground">发送余额</dt>
            <dd className="mt-1 truncate font-semibold">{typeof addressSettings?.send_balance === "number" ? addressSettings.send_balance : currentAddress ? openSettings?.enableSendMail ? "待同步" : "未开放" : "--"}</dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card id="create-mailbox" className="scroll-mt-4 rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><MailPlus className="h-5 w-5 text-brand-600" />获取新邮箱</CardTitle>
            <CardDescription>选择域名并创建新邮箱，成功后会自动保存凭据并进入工作台。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">邮箱名前缀</span>
              <Input aria-label="邮箱名前缀" value={name} onChange={(event) => setName(event.target.value)} placeholder="留空则随机生成" autoComplete="off" spellCheck={false} />
            </label>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">邮箱域名</div>
              <Select value={activeDomain} onValueChange={setDomain}>
                <SelectTrigger aria-label="邮箱域名"><SelectValue placeholder="选择域名" /></SelectTrigger>
                <SelectContent>{domainOptions.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border bg-slate-50 px-3 py-2.5 text-xs text-muted-foreground dark:bg-slate-900/40">
              创建后地址 <span className="ml-1 break-all font-mono font-semibold text-slate-800 dark:text-slate-200">{name.trim() || "随机前缀"}{activeDomain ? `@${activeDomain}` : ""}</span>
            </div>
            <Button className="w-full rounded-lg bg-brand-600 hover:bg-brand-700" disabled={mutation.isPending || !activeDomain} onClick={() => mutation.mutate({ name, domain: activeDomain, enablePrefix: true }, { onSuccess: (data) => { notifyTokenChanged(); showToast(`邮箱已创建：${data.address}`, "success", 3200); }, onError: (createError) => showToast(createError instanceof Error ? `创建失败：${createError.message}` : "创建邮箱失败", "error", 3600) })}>{mutation.isPending ? "创建中..." : "创建并登录"}</Button>
          </CardContent>
        </Card>

        <Card id="restore-mailbox" className="scroll-mt-4 rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-brand-600" />恢复邮箱凭据</CardTitle>
            <CardDescription>凭据仅保存在当前浏览器，并默认隐藏显示，避免旁观泄露。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">邮箱 JWT 凭据</span>
              <div className="relative">
                <Input aria-label="邮箱 JWT 凭据" type={showCredential ? "text" : "password"} value={credential} onChange={(event) => setCredential(event.target.value)} placeholder="粘贴已有邮箱凭据" className="pr-11 font-mono" autoComplete="off" spellCheck={false} />
                <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 h-8 w-8" aria-label={showCredential ? "隐藏邮箱凭据" : "显示邮箱凭据"} aria-pressed={showCredential} title={showCredential ? "隐藏邮箱凭据" : "显示邮箱凭据"} onClick={() => setShowCredential((value) => !value)}>{showCredential ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
              </div>
            </label>
            <div className="flex gap-2">
              <Button className="flex-1 rounded-lg" variant="secondary" disabled={!credential.trim() || isFetching} onClick={() => void restoreCredential()}><RotateCcw className="h-4 w-4" />{isFetching ? "验证中..." : "恢复并验证"}</Button>
              <Button variant="outline" className="rounded-lg" disabled={!hasStoredCredential} onClick={() => void logout()}><LogOut className="h-4 w-4" />退出邮箱</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div></>
  );
}

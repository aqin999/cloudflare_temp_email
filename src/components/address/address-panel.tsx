"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, KeyRound, MailPlus, RotateCcw, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAddressSettings, useCreateAddress, useOpenSettings } from "@/hooks/use-address";
import { clearStoredToken, getStoredToken, setStoredToken } from "@/lib/auth/token";
import { useUserStore } from "@/stores/user-store";

export function AddressPanel() {
  const queryClient = useQueryClient();
  const [credential, setCredential] = useState("");
  const hasToken = Boolean(credential || getStoredToken());
  const { data: openSettings } = useOpenSettings();
  const { data: addressSettings, error, isFetching, refetch } = useAddressSettings(hasToken);
  const mutation = useCreateAddress();
  const address = useUserStore((state) => state.address);
  const setAddressSession = useUserStore((state) => state.setAddressSession);
  const clearAddressSession = useUserStore((state) => state.clearAddressSession);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [copied, setCopied] = useState(false);
  const domains = useMemo(() => openSettings?.domains || [], [openSettings?.domains]);
  const activeDomain = domain || domains[0] || "";
  const currentAddress = addressSettings?.address || address;

  useEffect(() => { if (!credential) setCredential(getStoredToken()); }, [credential]);
  useEffect(() => { if (addressSettings?.address) setAddressSession(addressSettings.address, getStoredToken()); }, [addressSettings?.address, setAddressSession]);
  const domainOptions = useMemo(() => domains.map((item, index) => ({ label: openSettings?.domainLabels?.[index] || item, value: item })), [domains, openSettings?.domainLabels]);
  const notifyTokenChanged = () => {
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new Event("mailbox-token-changed"));
  };
  const restoreCredential = async () => {
    const value = credential.trim();
    if (!value) return;
    setStoredToken(value);
    notifyTokenChanged();
    await queryClient.invalidateQueries({ queryKey: ["address-settings"] });
    await queryClient.invalidateQueries({ queryKey: ["mails"] });
    await queryClient.invalidateQueries({ queryKey: ["sendbox"] });
    await refetch();
  };
  const logout = async () => {
    clearStoredToken();
    clearAddressSession();
    setCredential("");
    notifyTokenChanged();
    await queryClient.removeQueries({ queryKey: ["address-settings"] });
    await queryClient.removeQueries({ queryKey: ["mails"] });
    await queryClient.removeQueries({ queryKey: ["sendbox"] });
  };

  const copyAddress = async () => {
    if (!currentAddress) return;
    try {
      await navigator.clipboard.writeText(currentAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return <div className="mx-auto max-w-5xl space-y-5"><section className="flex flex-col gap-4 rounded-xl border bg-white p-5 shadow-sm dark:bg-slate-950 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><div className="text-xs font-semibold text-muted-foreground">当前邮箱地址</div><div className="mt-1 break-all font-mono text-lg font-bold">{currentAddress || "尚未创建或恢复邮箱"}</div><div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><span className={currentAddress ? "h-2 w-2 rounded-full bg-emerald-500" : "h-2 w-2 rounded-full bg-slate-300"} />{currentAddress ? "邮箱凭据有效，可开始收信" : "创建邮箱后会自动保存到当前设备"}</div></div><Button variant="outline" className="rounded-lg" disabled={!currentAddress} onClick={() => void copyAddress()}>{copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}{copied ? "已复制" : "复制地址"}</Button></section><div className="grid gap-5 lg:grid-cols-[1fr_1fr]"><Card className="rounded-xl shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2"><MailPlus className="h-5 w-5 text-emerald-600" /> 获取新邮箱</CardTitle><CardDescription>选择域名并创建新邮箱，成功后会自动保存凭据并进入工作台。</CardDescription></CardHeader><CardContent className="space-y-4"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="邮箱名前缀，留空则随机生成" /><Select value={activeDomain} onValueChange={setDomain}><SelectTrigger><SelectValue placeholder="选择域名" /></SelectTrigger><SelectContent>{domainOptions.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select><Button className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700" disabled={mutation.isPending || !activeDomain} onClick={() => mutation.mutate({ name, domain: activeDomain, enablePrefix: true }, { onSuccess: () => notifyTokenChanged() })}>{mutation.isPending ? "创建中..." : "创建并登录"}</Button>{mutation.data && <Alert variant="success"><AlertTitle>创建成功</AlertTitle><AlertDescription>当前邮箱：{mutation.data.address}</AlertDescription></Alert>}{mutation.isError && <Alert variant="destructive"><AlertTitle>创建失败</AlertTitle><AlertDescription>{mutation.error.message}</AlertDescription></Alert>}</CardContent></Card><Card className="rounded-xl shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-emerald-600" /> 恢复邮箱凭据</CardTitle><CardDescription>粘贴已有邮箱的 JWT，恢复原来的邮箱地址和收件箱。</CardDescription></CardHeader><CardContent className="space-y-4"><Input value={credential} onChange={(e) => setCredential(e.target.value)} placeholder="粘贴邮箱 JWT 凭据" /><div className="flex gap-2"><Button className="flex-1 rounded-lg" variant="secondary" disabled={!credential || isFetching} onClick={restoreCredential}><RotateCcw className="h-4 w-4" /> 恢复</Button><Button variant="outline" className="rounded-lg" onClick={logout}><Trash2 className="h-4 w-4" /> 清除</Button></div>{error && <Alert variant="destructive"><AlertTitle>凭据不可用</AlertTitle><AlertDescription>{error.message}</AlertDescription></Alert>}</CardContent></Card></div></div>;
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { KeyRound, MailPlus, RotateCcw, Trash2 } from "lucide-react";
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

  return <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[1fr_1fr]"><Card><CardHeader><CardTitle className="flex items-center gap-2"><MailPlus className="h-5 w-5 text-emerald-600" /> 获取新邮箱</CardTitle><CardDescription>通过后端 /api/new_address 创建邮箱，成功后自动保存 JWT 并登录。</CardDescription></CardHeader><CardContent className="space-y-4"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="邮箱名前缀，留空则随机生成" /><Select value={activeDomain} onValueChange={setDomain}><SelectTrigger><SelectValue placeholder="选择域名" /></SelectTrigger><SelectContent>{domainOptions.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select><Button className="w-full" disabled={mutation.isPending || !activeDomain} onClick={() => mutation.mutate({ name, domain: activeDomain, enablePrefix: true }, { onSuccess: () => notifyTokenChanged() })}>{mutation.isPending ? "创建中..." : "创建并登录"}</Button>{mutation.data && <Alert variant="success"><AlertTitle>创建成功</AlertTitle><AlertDescription>当前邮箱：{mutation.data.address}</AlertDescription></Alert>}{mutation.isError && <Alert variant="destructive"><AlertTitle>创建失败</AlertTitle><AlertDescription>{mutation.error.message}</AlertDescription></Alert>}</CardContent></Card><Card><CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-emerald-600" /> 恢复邮箱凭据</CardTitle><CardDescription>如果已有旧邮箱的 JWT，可以粘贴到这里恢复收件箱。</CardDescription></CardHeader><CardContent className="space-y-4"><Input value={credential} onChange={(e) => setCredential(e.target.value)} placeholder="粘贴邮箱 JWT 凭据" /><div className="flex gap-2"><Button className="flex-1" variant="secondary" disabled={!credential || isFetching} onClick={restoreCredential}><RotateCcw className="h-4 w-4" /> 恢复</Button><Button variant="outline" onClick={logout}><Trash2 className="h-4 w-4" /> 清除</Button></div><Alert><AlertTitle>当前邮箱</AlertTitle><AlertDescription><span className="break-all">{currentAddress || "未登录"}</span>{error && <span className="mt-2 block text-red-600">邮箱凭据无效或接口不可用：{error.message}</span>}</AlertDescription></Alert></CardContent></Card></div>;
}

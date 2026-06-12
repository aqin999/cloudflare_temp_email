import { apiFetch } from "./client";

const pathId = (value: number | string) => encodeURIComponent(String(value));
import type { BoundAddressResponse, UserOpenSettings, UserSettings } from "@/types/user";
import type { MailListResponse } from "@/types/mail";

export const fetchUserOpenSettings = () => apiFetch<UserOpenSettings>("/user_api/open_settings");
export const fetchUserSettings = () => apiFetch<UserSettings>("/user_api/settings");
export const loginUser = (email: string, password: string, cfToken = "") => apiFetch<{ jwt: string }>("/user_api/login", { method: "POST", body: { email, password, cf_token: cfToken } });
export const registerUser = (email: string, password: string, code = "", cfToken = "") => apiFetch<{ success: boolean }>("/user_api/register", { method: "POST", body: { email, password, code, cf_token: cfToken } });
export const sendUserVerifyCode = (email: string, cfToken = "") => apiFetch<{ success: boolean; expirationTtl?: number }>("/user_api/verify_code", { method: "POST", body: { email, cf_token: cfToken } });
export const fetchBoundAddresses = () => apiFetch<BoundAddressResponse>("/user_api/bind_address");
export const bindCurrentAddressToUser = () => apiFetch<{ success: boolean }>("/user_api/bind_address", { method: "POST" });
export const fetchBoundAddressJwt = (addressId: number | string) => apiFetch<{ jwt: string }>(`/user_api/bind_address_jwt/${pathId(addressId)}`);
export const unbindUserAddress = (addressId: number | string) => apiFetch<{ success: boolean }>("/user_api/unbind_address", { method: "POST", body: { address_id: addressId } });
export const transferUserAddress = (addressId: number | string, targetUserEmail: string) => apiFetch<{ success: boolean }>("/user_api/transfer_address", { method: "POST", body: { address_id: addressId, target_user_email: targetUserEmail } });
export const fetchUserMails = (limit = 20, offset = 0) => apiFetch<MailListResponse>(`/user_api/mails?limit=${limit}&offset=${offset}`);
export const deleteUserMail = (id: number | string) => apiFetch<string>(`/user_api/mails/${pathId(id)}`, { method: "DELETE" });

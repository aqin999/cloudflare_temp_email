import { apiFetch } from "./client";
import type { AddressSettings, NewAddressPayload, NewAddressResponse, OpenSettings } from "@/types/address";

export const fetchOpenSettings = () => apiFetch<OpenSettings>("/open_api/settings");
export const fetchAddressSettings = () => apiFetch<AddressSettings>("/api/settings");
export const createAddress = (payload: NewAddressPayload) => apiFetch<NewAddressResponse>("/api/new_address", { method: "POST", body: payload });
export const deleteAddress = () => apiFetch<string>("/api/delete_address", { method: "DELETE" });

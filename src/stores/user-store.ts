import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UserState {
  address: string;
  jwt: string;
  userEmail: string;
  userId: string;
  isAdmin: boolean;
  accessToken: string;
  userRole: string;
  setAddressSession: (address: string, jwt: string) => void;
  clearAddressSession: () => void;
  setAccountSession: (payload: { userEmail?: string; userId?: string | number; isAdmin?: boolean; accessToken?: string; userRole?: string }) => void;
  clearAccountSession: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      address: "",
      jwt: "",
      userEmail: "",
      userId: "",
      isAdmin: false,
      accessToken: "",
      userRole: "",
      setAddressSession: (address, jwt) => set({ address, jwt }),
      clearAddressSession: () => set({ address: "", jwt: "" }),
      setAccountSession: (payload) => set((state) => ({
        userEmail: payload.userEmail ?? state.userEmail,
        userId: payload.userId == null ? state.userId : String(payload.userId),
        isAdmin: payload.isAdmin ?? state.isAdmin,
        accessToken: payload.accessToken ?? state.accessToken,
        userRole: payload.userRole ?? state.userRole,
      })),
      clearAccountSession: () => set({ userEmail: "", userId: "", isAdmin: false, accessToken: "", userRole: "" }),
    }),
    { name: "user-store" }
  )
);

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ParsedMail } from "@/types/mail";

export type AccentTheme = "emerald" | "ocean" | "cyan" | "indigo" | "graphite";

interface MailboxState {
  currentMailId: number | null;
  sidebarOpen: boolean;
  darkMode: boolean;
  autoRefresh: boolean;
  notificationsEnabled: boolean;
  listMode: "paged" | "infinite";
  listDensity: "comfortable" | "compact";
  readingPane: boolean;
  accentTheme: AccentTheme;
  readMailIds: number[];
  unreadMailIds: number[];
  readThroughMailId: number | null;
  markMailRead: (id: number) => void;
  markMailUnread: (id: number) => void;
  markAllMailRead: (latestMailId: number) => void;
  clearReadMailIds: () => void;
  setListMode: (mode: "paged" | "infinite") => void;
  setListDensity: (density: "comfortable" | "compact") => void;
  setReadingPane: (enabled: boolean) => void;
  setAccentTheme: (theme: AccentTheme) => void;
  setCurrentMailId: (id: number | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleDarkMode: () => void;
  setAutoRefresh: (enabled: boolean) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
}

export const useMailboxStore = create<MailboxState>()(
  persist(
    (set) => ({
      currentMailId: null,
      sidebarOpen: true,
      darkMode: false,
      autoRefresh: false,
      notificationsEnabled: false,
      listMode: "paged",
      listDensity: "comfortable",
      readingPane: false,
      accentTheme: "emerald",
      readMailIds: [],
      unreadMailIds: [],
      readThroughMailId: null,
      markMailRead: (id) => set((state) => ({
        readMailIds: state.readThroughMailId !== null && id <= state.readThroughMailId
          ? state.readMailIds
          : state.readMailIds.includes(id) ? state.readMailIds : [...state.readMailIds, id].slice(-2000),
        unreadMailIds: state.unreadMailIds.filter((item) => item !== id),
      })),
      markMailUnread: (id) => set((state) => ({
        readMailIds: state.readMailIds.filter((item) => item !== id),
        unreadMailIds: state.readThroughMailId !== null && id <= state.readThroughMailId
          ? state.unreadMailIds.includes(id) ? state.unreadMailIds : [...state.unreadMailIds, id].slice(-2000)
          : state.unreadMailIds.filter((item) => item !== id),
      })),
      markAllMailRead: (latestMailId) => set((state) => {
        const readThroughMailId = Math.max(state.readThroughMailId ?? 0, latestMailId);
        return {
          readThroughMailId,
          readMailIds: state.readMailIds.filter((id) => id > readThroughMailId),
          unreadMailIds: state.unreadMailIds.filter((id) => id > readThroughMailId),
        };
      }),
      clearReadMailIds: () => set({ readMailIds: [], unreadMailIds: [], readThroughMailId: null }),
      setListMode: (mode) => set({ listMode: mode }),
      setListDensity: (density) => set({ listDensity: density }),
      setReadingPane: (enabled) => set({ readingPane: enabled }),
      setAccentTheme: (theme) => set({ accentTheme: theme }),
      setCurrentMailId: (id) => set({ currentMailId: id }),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleDarkMode: () => set((state) => ({ darkMode: !state.darkMode })),
      setAutoRefresh: (enabled) => set({ autoRefresh: enabled }),
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
    }),
    { name: "mailbox-store", partialize: (state) => ({ darkMode: state.darkMode, sidebarOpen: state.sidebarOpen, autoRefresh: state.autoRefresh, notificationsEnabled: state.notificationsEnabled, listMode: state.listMode, listDensity: state.listDensity, readingPane: state.readingPane, accentTheme: state.accentTheme, readMailIds: state.readMailIds, unreadMailIds: state.unreadMailIds, readThroughMailId: state.readThroughMailId }) }
  )
);

export function isMailRead(state: Pick<MailboxState, "readMailIds" | "unreadMailIds" | "readThroughMailId">, id: number) {
  if (state.unreadMailIds.includes(id)) return false;
  return state.readMailIds.includes(id) || (state.readThroughMailId !== null && id <= state.readThroughMailId);
}

export interface MailboxViewModel {
  mails: ParsedMail[];
  total: number;
}

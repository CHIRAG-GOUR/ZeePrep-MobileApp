import { create } from "zustand";

interface UIState {
  sidebarCollapsed: boolean;
  sidebarHovered: boolean;
  mobileNavOpen: boolean;
  testMode: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSidebarHovered: (hovered: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setTestMode: (active: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  sidebarHovered: false,
  mobileNavOpen: false,
  testMode: false,
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setSidebarHovered: (hovered) => set({ sidebarHovered: hovered }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setTestMode: (active) => set({ testMode: active }),
}));
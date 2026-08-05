"use client";

import { create } from "zustand";

export type ThemeMode = "modern";

interface ThemeState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: "modern",
  setTheme: (theme) => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("theme-futuristic-ai", "theme-xp", "dark");
      document.body.classList.remove("theme-futuristic-ai", "theme-xp", "dark");
    }
    set({ theme });
  },
}));

"use client";

import { create } from "zustand";

export type ThemeMode = "modern" | "windows-xp";

interface ThemeState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const getInitialTheme = (): ThemeMode => {
  if (typeof window === "undefined") return "modern";
  const stored = localStorage.getItem("zeeprep_theme");
  return (stored as ThemeMode) || "modern";
};

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    localStorage.setItem("zeeprep_theme", theme);
    if (typeof document !== "undefined") {
      if (theme === "windows-xp") {
        document.documentElement.classList.add("theme-xp");
        document.body.classList.add("theme-xp");
      } else {
        document.documentElement.classList.remove("theme-xp");
        document.body.classList.remove("theme-xp");
      }
    }
    set({ theme });
  },
  toggleTheme: () => {
    const next = get().theme === "windows-xp" ? "modern" : "windows-xp";
    get().setTheme(next);
  },
}));

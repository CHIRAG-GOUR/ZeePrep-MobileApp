"use client";

import { create } from "zustand";

export type ThemeMode = "modern" | "futuristic-ai";

interface ThemeState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const getInitialTheme = (): ThemeMode => {
  if (typeof window === "undefined") return "modern";
  const stored = localStorage.getItem("zeeprep_theme");
  return (stored as ThemeMode) === "futuristic-ai" ? "futuristic-ai" : "modern";
};

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    localStorage.setItem("zeeprep_theme", theme);
    if (typeof document !== "undefined") {
      if (theme === "futuristic-ai") {
        document.documentElement.classList.add("theme-futuristic-ai");
        document.body.classList.add("theme-futuristic-ai");
      } else {
        document.documentElement.classList.remove("theme-futuristic-ai");
        document.body.classList.remove("theme-futuristic-ai");
      }
    }
    set({ theme });
  },
  toggleTheme: () => {
    const next = get().theme === "futuristic-ai" ? "modern" : "futuristic-ai";
    get().setTheme(next);
  },
}));

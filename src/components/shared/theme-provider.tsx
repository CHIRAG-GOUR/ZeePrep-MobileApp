"use client";

import { useEffect } from "react";
import { useThemeStore } from "@/stores/theme-store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useThemeStore();

  useEffect(() => {
    const saved = (localStorage.getItem("zeeprep_theme") as "modern" | "windows-xp") || "modern";
    setTheme(saved);
  }, [setTheme]);

  return <>{children}</>;
}

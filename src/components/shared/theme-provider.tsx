"use client";

import { useEffect } from "react";
import { useThemeStore } from "@/stores/theme-store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { setTheme } = useThemeStore();

  useEffect(() => {
    const saved = (localStorage.getItem("zeeprep_theme") as "light" | "dark") || "light";
    setTheme(saved);
  }, [setTheme]);

  return <>{children}</>;
}

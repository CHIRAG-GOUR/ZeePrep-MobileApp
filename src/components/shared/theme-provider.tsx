"use client";

import { useEffect } from "react";
import { useThemeStore } from "@/stores/theme-store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { setTheme } = useThemeStore();

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("dark", "theme-xp");
      document.body.classList.remove("dark", "theme-xp");
      try {
        localStorage.removeItem("zeeprep_theme");
      } catch {}
    }
    setTheme("modern");
  }, [setTheme]);

  return <>{children}</>;
}

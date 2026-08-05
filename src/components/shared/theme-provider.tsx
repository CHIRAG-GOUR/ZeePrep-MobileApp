"use client";

import { useEffect } from "react";
import { useThemeStore } from "@/stores/theme-store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { setTheme } = useThemeStore();

  useEffect(() => {
    // Reset to crisp original light theme
    localStorage.setItem("zeeprep_theme", "light");
    setTheme("light");
  }, [setTheme]);

  return <>{children}</>;
}

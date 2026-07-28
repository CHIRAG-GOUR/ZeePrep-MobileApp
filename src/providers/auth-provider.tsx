"use client";

import { useEffect, type ReactNode } from "react";
import { useAuthStore } from "@/stores/auth-store";

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setLoading } = useAuthStore();

  useEffect(() => {
    // BYPASS FIREBASE AUTH: Immediately stop loading
    setLoading(false);
  }, [setLoading]);

  return <>{children}</>;
}
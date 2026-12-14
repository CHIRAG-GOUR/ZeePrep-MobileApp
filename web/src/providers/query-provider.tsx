"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { installCrashHandler } from "@/lib/crash-report";

export function QueryProvider({ children }: { children: ReactNode }) {
  useEffect(() => installCrashHandler(), []);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    // reducedMotion="user": every framer animation honours the OS reduce-motion setting.
    <QueryClientProvider client={queryClient}><MotionConfig reducedMotion="user">{children}</MotionConfig></QueryClientProvider>
  );
}
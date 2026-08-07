"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
// import { MobileNav } from "@/components/layout/mobile-nav";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { Loader2 } from "lucide-react";

import { RoleGuard } from "@/components/shared/role-guard";

import { cn } from "@/lib/utils";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const { sidebarCollapsed, sidebarHovered, testMode } = useUIStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    import("@/lib/firebase").then(({ auth }) => {
      if (!isLoading && !isAuthenticated && !auth.currentUser && pathname !== "/admin/seed") {
        router.push("/login");
      }
    });
  }, [isAuthenticated, isLoading, router, pathname]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-champagne">
        <div className="text-center">
          <Loader2 className="h-10 w-10 text-ink-deep animate-spin mx-auto mb-4" />
          <p className="text-sm text-text-on-light-muted font-bold">Loading ZeePrep LMS...</p>
        </div>
      </div>
    );
  }

  // Test mode: zero distractions — no sidebar, no topbar
  if (testMode) {
    return (
      <div className="min-h-screen bg-champagne">
        <div className="overflow-y-auto p-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {children}
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F4F5F9] text-slate-800 overflow-x-hidden">
      {/* Desktop fixed sidebar spacer */}
      <div
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-300 ease-in-out",
          sidebarHovered ? "w-64" : "w-16"
        )}
      >
        <Sidebar />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen pl-0">
        <Topbar />
        <div className="flex-1 p-6 md:p-8 max-w-7xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <RoleGuard>{children}</RoleGuard>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { LogOut, Menu, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { signOut } from "@/lib/auth";

export function Topbar() {
  const router = useRouter();
  const { user, role, logout: logoutStore } = useAuthStore();
  const { setMobileNavOpen } = useUIStore();

  const handleLogout = async () => {
    await signOut();
    logoutStore();
    document.cookie = "user_role=; path=/; max-age=0";
    router.push("/login");
  };

  const initials = user?.name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "ZP";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-glass-border-light bg-[rgba(248,231,201,0.85)] backdrop-blur-xl px-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="lg:hidden rounded-lg p-2 text-text-on-light-muted hover:bg-white/40"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h2 className="text-sm font-semibold text-text-on-light">
            Welcome back, {user?.name?.split(" ")[0] || "User"}
          </h2>
          <p className="text-xs text-text-on-light-muted">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="relative rounded-xl p-2.5 text-text-on-light-muted hover:bg-white/40 hover:text-ink-deep transition-colors"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent-coral" />
        </motion.button>

        <div className="flex items-center gap-3 pl-3 border-l border-glass-border-light">
          <Avatar className="h-9 w-9 border border-champagne-deep">
            <AvatarFallback className="text-xs bg-gradient-to-br from-ink-deep to-ink-mid text-white font-bold">{initials}</AvatarFallback>
          </Avatar>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-text-on-light">{user?.name || "User"}</p>
            <Badge variant="secondary" className="text-[10px] px-2 py-0 uppercase tracking-wider">
              {role || "student"}
            </Badge>
          </div>
          <Button variant="ghost" size="icon" onClick={handleLogout} className="text-text-on-light-muted hover:text-accent-coral">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}

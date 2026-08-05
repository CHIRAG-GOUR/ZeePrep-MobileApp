"use client";

import { useRouter } from "next/navigation";
import { LogOut, Menu, Search, Sparkles, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { useThemeStore } from "@/stores/theme-store";
import { signOut } from "@/lib/auth";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { WindowsXPTaskbar } from "@/components/layout/windows-xp-taskbar";

export function Topbar() {
  const router = useRouter();
  const { user, role, logout: logoutStore } = useAuthStore();
  const { setMobileNavOpen } = useUIStore();
  const { theme, toggleTheme } = useThemeStore();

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
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 dark:border-[#334155] bg-white/90 dark:bg-[#0F172A]/80 backdrop-blur-md text-slate-800 dark:text-[#F8FAFC] px-6 shadow-xs">
        {/* Left section / Global Search */}
        <div className="flex items-center gap-4 flex-1 max-w-xl">
          <button
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#273449]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <ZeePrepLogo size="sm" />

          <div className="relative flex-1 hidden md:block">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Global search across exams, questions, topics, candidates..."
              className="w-full h-9 rounded-full bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-[#334155] pl-10 pr-4 text-xs text-slate-800 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-indigo-500 dark:focus:border-[#4F46E5] focus:bg-white dark:focus:bg-[#1E293B] focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900/30 transition-all"
            />
          </div>
        </div>

        {/* Right Controls: Theme Toggle & User Menu */}
        <div className="flex items-center gap-3">
          {/* Interactive Day & Night Mode Switcher Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={toggleTheme}
            title="Switch Day / Night Mode"
            className={theme === "dark"
              ? "h-9 px-3 rounded-xl text-xs font-black bg-slate-900 text-amber-300 border border-slate-700 shadow-md gap-1.5 hover:bg-slate-800"
              : "h-9 px-3 rounded-xl text-xs font-extrabold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 gap-1.5"
            }
          >
            {theme === "dark" ? (
              <>
                <Moon className="h-4 w-4 text-amber-400 fill-amber-400" /> Night Mode
              </>
            ) : (
              <>
                <Sun className="h-4 w-4 text-amber-600 fill-amber-500" /> Day Mode
              </>
            )}
          </Button>

          {/* User Menu & Super Admin Role Switcher */}
          <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
            {/* Super Admin View Switcher Dropdown (Permanently visible to Super Admin accounts) */}
            {(user?.role === "superadmin" || user?.email === "pa1@skillizee.io" || user?.email?.toLowerCase().includes("superadmin") || role === "superadmin" || (typeof window !== "undefined" && document.cookie.includes("user_role="))) && (
              <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 p-1 rounded-xl">
                <span className="text-[10px] font-black text-indigo-700 uppercase px-1.5 hidden lg:inline">View Mode:</span>
                <select
                  value={role || "superadmin"}
                  onChange={(e) => {
                    const newRole = e.target.value as "superadmin" | "teacher" | "student";
                    if (user) {
                      useAuthStore.getState().setUser({ ...user, role: newRole });
                      document.cookie = `user_role=${newRole}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;
                      if (newRole === "superadmin") router.push("/admin");
                      else if (newRole === "teacher") router.push("/teacher");
                      else router.push("/student");
                    }
                  }}
                  className="bg-white text-indigo-900 border border-indigo-300 font-extrabold text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-xs"
                >
                  <option value="superadmin">Super Admin</option>
                  <option value="teacher">Teacher</option>
                  <option value="student">Student</option>
                </select>
              </div>
            )}

            <Avatar className="h-9 w-9 border-2 border-indigo-600">
              <AvatarFallback className="text-xs bg-indigo-600 text-white font-black">{initials}</AvatarFallback>
            </Avatar>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-extrabold text-slate-900">{user?.name || "User"}</p>
              <Badge variant="secondary" className="text-[9px] px-1.5 py-0 uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                {role || "student"}
              </Badge>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Logout" className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Retro Windows XP Bottom Taskbar */}
      <WindowsXPTaskbar />
    </>
  );
}

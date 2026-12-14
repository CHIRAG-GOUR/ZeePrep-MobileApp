"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import {
  LayoutDashboard, Brain, BarChart3, User,
  FileText, Users, BookOpen, GraduationCap, Layers,
  Trophy, FileSpreadsheet, Settings, Activity, Award, Building2
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const studentNav: NavItem[] = [
  { label: "Dashboard", href: "/student", icon: LayoutDashboard },
  { label: "My Exams", href: "/student/test", icon: Brain },
  { label: "Study Resources", href: "/student/resources", icon: Layers },
  { label: "Leaderboard", href: "/student/leaderboard", icon: Trophy },
  { label: "Reports", href: "/student/assessments", icon: FileText },
  { label: "Global Report", href: "/student/global-report", icon: Award },
  { label: "Profile", href: "/student/profile", icon: User },
];

const teacherNav: NavItem[] = [
  { label: "Dashboard", href: "/teacher", icon: LayoutDashboard },
  { label: "Live Monitor", href: "/teacher/monitor", icon: Activity },
  { label: "Question Bank", href: "/teacher/questions", icon: BookOpen },
  { label: "Active Exams", href: "/teacher/assessments", icon: Brain },
  { label: "Study Resources", href: "/teacher/resources", icon: Layers },
  { label: "Student Roster", href: "/teacher/roster", icon: Users },
  { label: "Leaderboard", href: "/teacher/leaderboard", icon: Trophy },
  { label: "Reports", href: "/admin/reports", icon: FileText },
  { label: "Profile", href: "/student/profile", icon: User },
];

const adminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Live Monitor", href: "/teacher/monitor", icon: Activity },
  { label: "User Control", href: "/admin/users", icon: Users },
  { label: "Classes & Hierarchy", href: "/admin/hierarchy", icon: Layers },
  { label: "Schools & Students", href: "/admin/schools", icon: Building2 },
  { label: "Question Bank", href: "/admin/upload", icon: FileSpreadsheet },
  { label: "Exams", href: "/admin/exams", icon: Brain },
  { label: "Study Resources", href: "/teacher/resources", icon: Layers },
  { label: "Reports", href: "/admin/reports", icon: FileText },
  { label: "Analytics Hub", href: "/admin/analytics", icon: BarChart3 },
  { label: "Audit Logs", href: "/admin/audit", icon: Activity },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

const roleNavMap: Record<string, NavItem[]> = {
  student: studentNav,
  teacher: teacherNav,
  admin: adminNav,
  superadmin: adminNav,
};

import { useUIStore } from "@/stores/ui-store";

export function Sidebar() {
  const pathname = usePathname();
  const { role } = useAuthStore();
  const { setSidebarHovered } = useUIStore();
  const [isHovered, setIsHovered] = useState(false);

  const navItems = roleNavMap[role || "student"] || studentNav;

  const handleMouseEnter = () => {
    setIsHovered(true);
    setSidebarHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setSidebarHovered(false);
  };

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="fixed left-0 top-0 bottom-0 z-50 h-screen shrink-0 transition-all duration-300 ease-in-out"
    >
      <aside
        className={cn(
          "h-full bg-white/95 backdrop-blur-xl border-r border-slate-200/80 shadow-xl flex flex-col justify-between p-3 transition-all duration-300 ease-in-out",
          isHovered ? "w-64" : "w-16"
        )}
      >
        <div className="space-y-6">
          {/* Header Logo */}
          <div className={cn("flex items-center pb-4 border-b border-slate-100", isHovered ? "px-2 justify-start gap-3" : "justify-center")}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white font-bold shadow-md shadow-indigo-200">
              <GraduationCap className="h-5 w-5" />
            </div>
            {isHovered && (
              <span className="text-lg font-display font-black text-slate-900 tracking-tight transition-opacity duration-200">
                ZeePrep
              </span>
            )}
          </div>

          {/* Navigation Item List */}
          <nav className="space-y-1.5 overflow-y-auto max-h-[calc(100vh-140px)] pr-1">
            {navItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/student" &&
                 item.href !== "/admin" &&
                 item.href !== "/teacher" &&
                 item.href !== "/" &&
                 pathname.startsWith(item.href + "/"));

              return (
                <Link key={`${item.label}-${item.href}`} href={item.href}>
                  <div
                    className={cn(
                      "flex items-center gap-3 rounded-2xl px-3 py-3 text-xs font-extrabold transition-all duration-200 cursor-pointer",
                      !isHovered ? "justify-center px-0" : "",
                      isActive
                        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200 ring-2 ring-indigo-500/20"
                        : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"
                    )}
                    title={!isHovered ? item.label : undefined}
                  >
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        isActive ? "text-white" : "text-slate-400 group-hover:text-indigo-600"
                      )}
                    />
                    {isHovered && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Info */}
        {isHovered && (
          <div className="pt-3 border-t border-slate-100 text-center">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">ZeePrep Platform v2.5</p>
          </div>
        )}
      </aside>
    </div>
  );
}

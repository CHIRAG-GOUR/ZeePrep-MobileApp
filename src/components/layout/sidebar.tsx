"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import {
  LayoutDashboard, Brain, BarChart3, User,
  FileText, PlusCircle, Users, BookOpen,
  GraduationCap, Layers, ChevronRight, Trophy, FileSpreadsheet,
  Settings, Building2, ShieldCheck, Sparkles, Activity, KeyRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const studentNav: NavItem[] = [
  { label: "Dashboard", href: "/student", icon: LayoutDashboard },
  { label: "My Subjects", href: "/student/subjects", icon: BookOpen },
  { label: "My Exams", href: "/student/test", icon: Brain },
  { label: "Attempt Exam", href: "/student/test", icon: PlusCircle },
  { label: "Reports", href: "/student/assessments", icon: FileText },
  { label: "Global Report", href: "/student/global-report", icon: Sparkles },
  { label: "Profile", href: "/student/profile", icon: User },
  { label: "Settings", href: "/student/settings", icon: Settings },
];

const teacherNav: NavItem[] = [
  { label: "Dashboard", href: "/teacher", icon: LayoutDashboard },
  { label: "Question Bank", href: "/teacher/questions", icon: BookOpen },
  { label: "Create Exam", href: "/teacher/assessments/create", icon: PlusCircle },
  { label: "Active Exams", href: "/teacher/assessments", icon: Brain },
  { label: "Students & Roster", href: "/teacher/roster", icon: Users },
  { label: "Leaderboard", href: "/teacher/leaderboard", icon: Trophy },
  { label: "Reports", href: "/admin/reports", icon: FileText },
  { label: "Profile", href: "/student/profile", icon: User },
  { label: "Settings", href: "/student/settings", icon: Settings },
];

const adminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Schools", href: "/admin/schools", icon: Building2 },
  { label: "Classes", href: "/admin/hierarchy", icon: Layers },
  { label: "Subjects", href: "/admin/subjects", icon: BookOpen },
  { label: "Question Bank", href: "/admin/upload", icon: FileSpreadsheet },
  { label: "Exams", href: "/admin/exams", icon: Brain },
  { label: "Reports", href: "/admin/reports", icon: FileText },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Diagnostics", href: "/admin/diagnostics", icon: Sparkles },
  { label: "Audit Logs", href: "/admin/audit", icon: Activity },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

const roleNavMap: Record<string, NavItem[]> = {
  student: studentNav,
  teacher: teacherNav,
  admin: adminNav,
  superadmin: adminNav,
};

export function Sidebar() {
  const pathname = usePathname();
  const { role } = useAuthStore();
  const [isHovered, setIsHovered] = useState<boolean>(false);

  const navItems = roleNavMap[role || "student"] || studentNav;

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="fixed left-0 top-6 z-50 transition-all duration-300"
    >
      <motion.aside
        initial={false}
        animate={{
          x: isHovered ? "0%" : "-82%",
          scale: isHovered ? 1 : 0.98,
          boxShadow: isHovered
            ? "0 20px 35px -5px rgba(79, 70, 229, 0.15), 0 10px 15px -5px rgba(0, 0, 0, 0.08)"
            : "0 10px 25px -5px rgba(0,0,0,0.05)",
        }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className="w-64 h-fit max-h-[85vh] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-r-3xl rounded-bl-3xl p-4 space-y-4 shadow-xl"
      >
        {/* Logo & Unfold Indicator Handle */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 px-2">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white font-bold shadow-md shadow-indigo-200">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-lg font-display font-black text-slate-900 tracking-tight">
              ZeePrep
            </span>
          </div>

          <div className={cn("text-slate-400 transition-transform duration-300", !isHovered && "animate-pulse")}>
            <ChevronRight className={cn("h-5 w-5 transition-transform duration-300", isHovered && "rotate-180")} />
          </div>
        </div>

        {/* Navigation Item List */}
        <nav className="space-y-1.5">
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
                <motion.div
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-all duration-200",
                    isActive
                      ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200 ring-2 ring-indigo-500/20"
                      : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-white" : "text-slate-400 group-hover:text-indigo-600"
                    )}
                  />
                  <span className="font-display font-extrabold tracking-wide">{item.label}</span>
                </motion.div>
              </Link>
            );
          })}
        </nav>
      </motion.aside>
    </div>
  );
}

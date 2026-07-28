"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { ROUTES } from "@/lib/constants";
import {
  LayoutDashboard, BookOpen, Brain, FolderOpen, Bot,
  Users, FileText, ClipboardList, PlusCircle,
  BarChart3, Upload, Building2, ChevronLeft, GraduationCap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const studentNav: NavItem[] = [
  { label: "Dashboard", href: ROUTES.STUDENT.DASHBOARD, icon: LayoutDashboard },
  { label: "Mock Tests", href: ROUTES.STUDENT.TEST, icon: Brain },
  { label: "Resources", href: ROUTES.STUDENT.RESOURCES, icon: FolderOpen },
  { label: "AI Tutor", href: ROUTES.STUDENT.AI_TUTOR, icon: Bot },
];

const teacherNav: NavItem[] = [
  { label: "Dashboard", href: ROUTES.TEACHER.DASHBOARD, icon: LayoutDashboard },
  { label: "Student Roster", href: ROUTES.TEACHER.ROSTER, icon: Users },
  { label: "Content", href: ROUTES.TEACHER.CONTENT, icon: BookOpen },
  { label: "Assessments", href: ROUTES.TEACHER.ASSESSMENTS, icon: ClipboardList },
];

const adminNav: NavItem[] = [
  { label: "Dashboard", href: ROUTES.ADMIN.DASHBOARD, icon: LayoutDashboard },
  { label: "Bulk Upload", href: ROUTES.ADMIN.UPLOAD, icon: Upload },
  { label: "Reports", href: ROUTES.ADMIN.REPORTS, icon: BarChart3 },
  { label: "School Setup", href: ROUTES.ADMIN.HIERARCHY, icon: Building2 },
];

const roleNavMap: Record<string, NavItem[]> = {
  student: studentNav,
  teacher: teacherNav,
  admin: adminNav,
};

export function Sidebar() {
  const pathname = usePathname();
  const { role } = useAuthStore();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();

  const navItems = roleNavMap[role || "student"] || studentNav;

  return (
    <motion.aside
      initial={false}
      animate={{ width: sidebarCollapsed ? 72 : 260 }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      className="fixed left-0 top-0 z-40 flex h-screen flex-col bg-ink-deep border-r border-black/10"
    >
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 px-4 border-b border-white/10">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
          <GraduationCap className="h-5 w-5 text-white" />
        </div>
        <AnimatePresence>
          {!sidebarCollapsed && (
            <motion.span
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="text-[28px] font-display font-bold text-white tracking-wide"
            >
              ZeePrep
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));
          return (
            <Link key={item.href} href={item.href}>
              <motion.div
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.98 }}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "glass-dark text-white font-semibold"
                    : "text-white/60 hover:bg-white/10 hover:text-white"
                )}
              >
                <item.icon className={cn("h-5 w-5 shrink-0", isActive ? "text-white" : "text-white/70")} />
                <AnimatePresence>
                  {!sidebarCollapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t border-white/10 p-3">
        <button
          onClick={toggleSidebar}
          className="flex w-full items-center justify-center rounded-xl p-2 text-white/40 hover:bg-white/10 hover:text-white transition-colors"
        >
          <motion.div animate={{ rotate: sidebarCollapsed ? 180 : 0 }} transition={{ duration: 0.3 }}>
            <ChevronLeft className="h-5 w-5" />
          </motion.div>
        </button>
      </div>
    </motion.aside>
  );
}

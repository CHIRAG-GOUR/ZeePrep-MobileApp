"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Menu, Search, Bot, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuthStore, isRealSuperAdminUser } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { signOut } from "@/lib/auth";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { AICopilotModal } from "@/components/shared/ai-copilot-modal";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import type { TeacherApprovalNotification } from "@/types";
import { UserCheck } from "lucide-react";

export function Topbar() {
  const router = useRouter();
  const { user, role, logout: logoutStore } = useAuthStore();
  const { setMobileNavOpen } = useUIStore();
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const handleLogout = async () => {
    await signOut();
    logoutStore();
    document.cookie = "user_role=; path=/; max-age=0";
    router.push("/login");
  };

  const initials =
    user?.name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "ZP";

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 backdrop-blur-md text-slate-800 px-6 shadow-xs">
        {/* Left section / Global Search */}
        <div className="flex items-center gap-4 flex-1 max-w-xl">
          <button
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>

          <ZeePrepLogo size="sm" />

          <div className="relative flex-1 hidden md:block">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              aria-label="Global search across exams, questions, topics, candidates..." placeholder="Global search across exams, questions, topics, candidates..."
              className="w-full h-9 rounded-full bg-slate-100 border border-slate-200 pl-10 pr-4 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all"
            />
          </div>
        </div>

        {/* Right Controls: AI Copilot, Notifications & User Menu */}
        <div className="flex items-center gap-3">
          {/* AI Copilot Button */}
          <Button
            onClick={() => setCopilotOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-9 px-3 text-xs font-bold gap-2 shadow-xs"
          >
            <Bot className="h-4 w-4" />
            <span className="hidden sm:inline">AI Copilot</span>
          </Button>

          {/* Notifications Bell */}
          <TopbarNotifications isSuperAdmin={isRealSuperAdminUser(user)} />

          {/* Super Admin Role Switcher / View Mode (Super Admin ONLY) */}
          {isRealSuperAdminUser(user) && (
            <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 p-1 rounded-xl">
              <span className="text-[10px] font-black text-indigo-700 uppercase px-1.5 hidden lg:inline">
                VIEW MODE:
              </span>
              <select
                value={useAuthStore.getState().viewMode || "superadmin"}
                onChange={(e) => {
                  const newMode = e.target.value as "superadmin" | "teacher" | "student";
                  useAuthStore.getState().setViewMode(newMode);
                  if (newMode === "superadmin") router.push("/admin");
                  else if (newMode === "teacher") router.push("/teacher");
                  else router.push("/student");
                }}
                className="bg-white text-indigo-900 border border-indigo-300 font-extrabold text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-xs"
              >
                <option value="superadmin">Super Admin</option>
                <option value="teacher">Teacher</option>
                <option value="student">Student</option>
              </select>
            </div>
          )}

          <Avatar className="h-9 w-9 border-2 border-indigo-600 overflow-hidden">
            {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user?.name || "Avatar"} className="object-cover" />}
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
      </header>

      {/* AI Copilot Modal */}
      <AICopilotModal isOpen={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </>
  );
}

function TopbarNotifications({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const router = useRouter();
  const [showNotifications, setShowNotifications] = useState(false);

  const { data: notifications = [] } = useQuery<TeacherApprovalNotification[]>({
    queryKey: ["superadmin-notifications"],
    queryFn: async () => {
      if (!isSuperAdmin) return [];
      return queryDocuments<TeacherApprovalNotification>(COLLECTIONS.NOTIFICATIONS, [
        where("type", "==", "TEACHER_APPROVAL_REQUEST"),
      ]);
    },
    enabled: isSuperAdmin,
    refetchInterval: 15000,
  });

  const pendingNotifs = notifications.filter((n) => n.status !== "acknowledged");

  return (
    <div className="relative">
      <button
        onClick={() => setShowNotifications(!showNotifications)}
        className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 relative"
        title="Notifications"
      >
        <Bell className="h-4 w-4" />
        {isSuperAdmin && pendingNotifs.length > 0 && (
          <>
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-amber-500 animate-ping"></span>
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-amber-500"></span>
          </>
        )}
      </button>

      {showNotifications && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3 z-50">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-indigo-600" />
              <span>{isSuperAdmin ? "Super Admin Notifications" : "Notifications"}</span>
            </h4>
            {isSuperAdmin && pendingNotifs.length > 0 && (
              <span className="text-[10px] text-amber-800 font-extrabold bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                {pendingNotifs.length} New Request{pendingNotifs.length > 1 ? "s" : ""}
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
            {isSuperAdmin && pendingNotifs.length > 0 ? (
              pendingNotifs.map((n) => (
                <div key={n.id} className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="font-extrabold text-amber-950 flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 text-amber-600" /> New Teacher Request
                    </p>
                    <span className="text-[9px] text-amber-700 font-mono">
                      {n.createdAt ? new Date(n.createdAt.toMillis()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-slate-800">{n.teacherName} ({n.teacherEmail})</p>
                  <p className="text-[10px] text-slate-600">
                    Subject: {n.subject} | Class {n.requestedClass} ({n.requestedSection}) {n.requestedStream ? `— ${n.requestedStream}` : ""}
                  </p>
                  <Button
                    onClick={() => {
                      setShowNotifications(false);
                      router.push("/admin/users?tab=approvals");
                    }}
                    className="w-full h-7 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[10px] rounded-lg mt-1"
                  >
                    Open ZeePrep Approval Requests →
                  </Button>
                </div>
              ))
            ) : (
              <div className="p-3 text-center text-slate-500 text-xs font-medium">
                No new unread notifications.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

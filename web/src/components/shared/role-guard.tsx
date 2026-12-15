"use client";

import { usePathname } from "next/navigation";
import { useAuthStore, isRealSuperAdminUser } from "@/stores/auth-store";
import { pendingMessage } from "@/lib/auth";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface RoleGuardProps {
  children: React.ReactNode;
}

export function RoleGuard({ children }: RoleGuardProps) {
  const pathname = usePathname();
  const { user, realRole, isLoading } = useAuthStore();

  if (isLoading) return <>{children}</>;

  // Real authenticated user role from Firestore profile
  const actualRole = realRole || user?.role || "student";
  const userStatus = user?.status || "active";
  const isSuperAdmin = isRealSuperAdminUser(user) || actualRole === "superadmin";

  // Account status restrictions
  if (userStatus === "pending") {
    return <UnauthorizedState role={actualRole} path={pathname} message={pendingMessage({ role: actualRole })} />;
  }

  if (userStatus === "rejected") {
    return <UnauthorizedState role={actualRole} path={pathname} message="Your registration was not approved. Please contact your school." />;
  }

  if (userStatus === "disabled" || userStatus === "blocked") {
    return <UnauthorizedState role={actualRole} path={pathname} message="Your account has been disabled. Please contact your Administrator." />;
  }

  // ─── STRICT REAL ROLE-BASED AUTHORIZATION ────────────────────────────
  // 1. Admin & Super Admin routes (/admin/*)
  if (pathname.startsWith("/admin")) {
    // Teachers use the shared Reports page (linked from their sidebar).
    const teacherAllowed = actualRole === "teacher" && pathname.startsWith("/admin/reports");
    if (!isSuperAdmin && actualRole !== "admin" && !teacherAllowed) {
      // Teachers and Students are strictly blocked from /admin routes
      return <UnauthorizedState role={actualRole} path={pathname} message="Administrative control panels are restricted to authorized Administrators." />;
    }

    if (!isSuperAdmin && pathname === "/admin/settings") {
      return <UnauthorizedState role={actualRole} path={pathname} message="Super Admin configuration settings are restricted to Super Admin accounts." />;
    }
  }

  // 2. Teacher routes (/teacher/*)
  if (pathname.startsWith("/teacher")) {
    if (!isSuperAdmin && actualRole !== "admin" && actualRole !== "teacher") {
      // Students are strictly blocked from /teacher routes
      return <UnauthorizedState role={actualRole} path={pathname} message="Teacher control panels are restricted to authorized Faculty." />;
    }
  }

  return <>{children}</>;
}

function UnauthorizedState({ role, path, message }: { role: string; path: string; message: string }) {
  const defaultDashboard = role === "superadmin" || role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/student";

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-md text-center shadow-xl space-y-4">
        <div className="h-16 w-16 rounded-3xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-black text-slate-900 font-display">Access Restricted</h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">{message}</p>
        </div>
        <div className="p-3 bg-canvas rounded-2xl border border-slate-200 text-[11px] font-mono text-slate-600">
          Authenticated Role: <strong className="uppercase text-indigo-600">{role}</strong> | Route: {path}
        </div>
        <Link href={defaultDashboard}>
          <Button className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-md gap-2">
            <ArrowLeft className="h-4 w-4" /> Return to My Portal
          </Button>
        </Link>
      </div>
    </div>
  );
}

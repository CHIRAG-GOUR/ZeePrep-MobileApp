"use client";

import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface RoleGuardProps {
  children: React.ReactNode;
}

const ROLE_PERMISSIONS: Record<string, string[]> = {
  superadmin: ["/admin", "/teacher", "/student", "/exam"],
  admin: ["/admin", "/teacher", "/student", "/exam"],
  teacher: ["/teacher", "/admin/reports", "/student", "/exam"],
  student: ["/student", "/exam"],
};

export function RoleGuard({ children }: RoleGuardProps) {
  const pathname = usePathname();
  const { user, role, isLoading } = useAuthStore();

  if (isLoading) return <>{children}</>;

  const userRole = role || user?.role || "student";
  const allowedPrefixes = ROLE_PERMISSIONS[userRole] || ["/student", "/exam"];

  // Special restrictions
  if (userRole === "admin" && pathname === "/admin/settings") {
    return <UnauthorizedState role={userRole} path={pathname} message="Super Admin configuration settings are restricted to Super Admin accounts." />;
  }

  if (userRole === "teacher" && pathname.startsWith("/admin") && !pathname.startsWith("/admin/reports")) {
    return <UnauthorizedState role={userRole} path={pathname} message="Administrative control panels are restricted to School Administrators." />;
  }

  if (userRole === "student" && (pathname.startsWith("/admin") || pathname.startsWith("/teacher"))) {
    return <UnauthorizedState role={userRole} path={pathname} message="Teacher & Administrative control panels are restricted." />;
  }

  const isAllowed = allowedPrefixes.some((prefix) => pathname.startsWith(prefix)) || pathname === "/";

  if (!isAllowed) {
    return <UnauthorizedState role={userRole} path={pathname} message="You do not have permission to access this portal page." />;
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
        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-[11px] font-mono text-slate-600">
          Role: <strong className="uppercase text-indigo-600">{role}</strong> | Route: {path}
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

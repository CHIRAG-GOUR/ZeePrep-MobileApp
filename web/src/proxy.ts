import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const userRole = req.cookies.get("user_role")?.value || "";

  // 1. Unauthenticated or empty role accessing protected routes -> Redirect to Login
  if (!userRole) {
    if (pathname.startsWith("/admin") || pathname.startsWith("/teacher") || pathname.startsWith("/student")) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  // 2. Super Admin & Admin access
  if (userRole === "superadmin" || userRole === "admin") {
    return NextResponse.next();
  }

  // 3. Prevent Students from accessing /teacher/* and /admin/*
  if (userRole === "student") {
    if (pathname.startsWith("/teacher") || pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/student", req.url));
    }
  }

  // 4. Prevent Teachers from accessing /admin/* (except allowed reports)
  if (userRole === "teacher") {
    if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/reports")) {
      return NextResponse.redirect(new URL("/teacher", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/student/:path*", "/teacher/:path*", "/admin/:path*", "/exam/:path*"],
};

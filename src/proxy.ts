import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const userRole = req.cookies.get("user_role")?.value || "";

  // 1. Super Admin has unrestricted access to ALL tabs and routes across the application
  if (userRole === "superadmin" || userRole === "admin") {
    return NextResponse.next();
  }

  // 2. Prevent Students from accessing /teacher/* and /admin/*
  if (userRole === "student") {
    if (pathname.startsWith("/teacher") || pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/student", req.url));
    }
  }

  // 3. Prevent Teachers from accessing /admin/*
  if (userRole === "teacher") {
    if (pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/teacher", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/student/:path*", "/teacher/:path*", "/admin/:path*", "/exam/:path*"],
};

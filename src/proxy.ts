import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const userRole = req.cookies.get("user_role")?.value || "";

  // 1. Prevent Students from accessing /teacher/* and /admin/*
  if (userRole === "student") {
    if (pathname.startsWith("/teacher") || pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/student", req.url));
    }
  }

  // 2. Prevent Teachers from accessing /admin/*
  if (userRole === "teacher") {
    if (pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/teacher", req.url));
    }
  }

  // 3. Prevent Admins from accessing student live exam attempt pages
  if (userRole === "admin" || userRole === "superadmin") {
    if (pathname.startsWith("/student/test") || pathname.startsWith("/exam/")) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/student/:path*", "/teacher/:path*", "/admin/:path*", "/exam/:path*"],
};

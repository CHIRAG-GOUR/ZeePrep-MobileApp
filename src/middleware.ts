import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedRoutes = {
  "/student": "student",
  "/teacher": "teacher",
  "/admin": "admin",
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow access to seed page for development
  if (pathname === "/admin/seed") {
    return NextResponse.next();
  }

  // Check if route needs protection
  for (const [route, requiredRole] of Object.entries(protectedRoutes)) {
    if (pathname.startsWith(route)) {
      const role = request.cookies.get("user_role")?.value;

      if (!role) {
        return NextResponse.redirect(new URL("/login", request.url));
      }

      if (role !== requiredRole) {
        return NextResponse.redirect(new URL(`/${role}`, request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/student/:path*", "/teacher/:path*", "/admin/:path*"],
};
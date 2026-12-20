import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { isStaffRole } from "@/lib/rbac";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const path = nextUrl.pathname;
  const session = req.auth;
  const isApi = path.startsWith("/api/");

  const isAdminArea = path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/");
  const isAccountArea = path.startsWith("/tai-khoan") || path.startsWith("/api/account/");

  if (isAdminArea) {
    if (!session?.user) {
      if (isApi) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
      const cb = path + nextUrl.search;
      return NextResponse.redirect(
        new URL(`/dang-nhap?callbackUrl=${encodeURIComponent(cb)}`, nextUrl)
      );
    }
    if (!isStaffRole(session.user.role)) {
      if (isApi) return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
      return NextResponse.redirect(new URL("/", nextUrl));
    }
  }

  if (isAccountArea && !session?.user) {
    if (isApi) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    const cb = path + nextUrl.search;
    return NextResponse.redirect(
      new URL(`/dang-nhap?callbackUrl=${encodeURIComponent(cb)}`, nextUrl)
    );
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/tai-khoan",
    "/tai-khoan/:path*",
    "/api/admin/:path*",
    "/api/account/:path*",
  ],
};

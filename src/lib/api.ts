import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasPermission, isStaffRole } from "@/lib/rbac";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function getClientIp(req: Request): string {
  const headers = req.headers;
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return headers.get("x-real-ip") || "unknown";
}

/** Yêu cầu đăng nhập bất kỳ (khách/khách hàng) */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) return { session: null, response: fail("Chưa đăng nhập", 401) };
  return { session, response: null };
}

/** Yêu cầu nhân viên; nếu truyền permission thì kiểm tra thêm quyền cụ thể */
export async function requireStaff(permission?: string) {
  const session = await auth();
  if (!session?.user?.id) return { session: null, response: fail("Chưa đăng nhập", 401) };
  if (!isStaffRole(session.user.role)) {
    return { session: null, response: fail("Không có quyền truy cập", 403) };
  }
  if (permission && !hasPermission(session.user.permissions, permission)) {
    return { session: null, response: fail("Bạn không có quyền thực hiện thao tác này", 403) };
  }
  return { session, response: null };
}

/** Đọc body JSON an toàn, trả null nếu không hợp lệ */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

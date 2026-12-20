import { prisma } from "@/lib/db";

interface AuditInput {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  detail?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
}

/** Ghi nhật ký hoạt động quản trị. Không bao giờ ghi mật khẩu/token/secret vào detail. */
export async function writeAuditLog(input: AuditInput): Promise<void> {
  try {
    const detail = input.detail ? sanitizeDetail(input.detail) : undefined;
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        detail: detail as object | undefined,
        ip: input.ip ?? null,
        userAgent: input.userAgent?.slice(0, 300) ?? null,
      },
    });
  } catch (err) {
    // Không để lỗi ghi log làm hỏng nghiệp vụ chính
    console.error("[audit] Không ghi được nhật ký:", (err as Error).message);
  }
}

const SECRET_KEYS = /password|secret|token|apikey|api_key|checksum|authorization/i;

function sanitizeDetail(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SECRET_KEYS.test(k)) {
      out[k] = "[REDACTED]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = sanitizeDetail(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

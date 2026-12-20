import type { NextAuthConfig } from "next-auth";

/**
 * Cấu hình dùng chung cho Edge (middleware) – KHÔNG import Prisma/bcrypt ở đây.
 */
export const authConfig = {
  pages: {
    signIn: "/dang-nhap",
    error: "/dang-nhap",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 30, // 30 ngày
  },
  trustHost: true,
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as typeof user & { role?: string; permissions?: string[] };
        token.id = u.id;
        token.role = u.role ?? "CUSTOMER";
        token.permissions = u.permissions ?? [];
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? "";
        session.user.role = (token.role as string) ?? "CUSTOMER";
        session.user.permissions = (token.permissions as string[]) ?? [];
      }
      return session;
    },
  },
} satisfies NextAuthConfig;

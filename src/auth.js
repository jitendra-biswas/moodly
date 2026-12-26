import "server-only";

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { credentialsSchema } from "@/lib/auth-validation";
import { getPrismaClient } from "@/lib/prisma";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "@/lib/password";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function isConfiguredAdminEmail(email) {
  if (!email || !process.env.ADMIN_EMAILS) return false;
  const normalized = email.trim().toLowerCase();
  return process.env.ADMIN_EMAILS
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalized);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: {
    signIn: "/sign-in",
  },
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SECONDS,
    updateAge: 60 * 60 * 24,
  },
  jwt: {
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email address", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (process.env.NEXT_PUBLIC_AUTH_ENABLED !== "true") return null;
        const parsed = credentialsSchema.safeParse({
          email: credentials?.email,
          password: credentials?.password,
        });
        if (!parsed.success) return null;

        const prisma = getPrismaClient();
        const isEnvAdmin = isConfiguredAdminEmail(parsed.data.email);
        const envAdminPass = process.env.ADMIN_PASS?.trim() || "";
        const envAdminPassMatches = Boolean(isEnvAdmin && envAdminPass && parsed.data.password === envAdminPass);

        let user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          include: { profile: true },
        });

        if (!user && envAdminPassMatches) {
          const passwordHash = await hashPassword(envAdminPass);
          user = await prisma.user.create({
            data: {
              email: parsed.data.email,
              passwordHash,
              role: "admin",
              emailVerifiedAt: new Date(),
              profile: {
                create: {
                  fullName: "Admin",
                  email: parsed.data.email,
                },
              },
            },
            include: { profile: true },
          });
        }

        const passwordMatches = await verifyPassword(
          parsed.data.password,
          user?.passwordHash || DUMMY_PASSWORD_HASH,
        );

        if (!user || (!passwordMatches && !envAdminPassMatches)) return null;
        const role = isEnvAdmin ? "admin" : (user.role || "user");
        if (isEnvAdmin && user.role !== "admin") {
          await prisma.user.update({
            where: { id: user.id },
            data: { role: "admin" },
          });
        }
        return {
          id: user.id,
          email: user.email,
          name: user.profile?.fullName || null,
          image: user.profile?.avatarUrl || null,
          role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      const now = Date.now();
      if (user) {
        token.role = user.role || "user";
        token.sessionStartedAt = now;
        token.sessionEndsAt = now + SESSION_MAX_AGE_SECONDS * 1000;
        return token;
      }

      if (typeof token.sessionEndsAt === "number" && now >= token.sessionEndsAt) {
        return null;
      }

      return token;
    },
    async session({ session, token }) {
      if (!token?.sub || (typeof token.sessionEndsAt === "number" && Date.now() >= token.sessionEndsAt)) {
        return { expires: new Date(0).toISOString() };
      }

      if (session.user) {
        session.user.id = token.sub;
        session.user.role = token.role || "user";
      }

      if (typeof token.sessionEndsAt === "number") {
        session.expires = new Date(token.sessionEndsAt).toISOString();
        session.sessionEndsAt = token.sessionEndsAt;
      }

      return session;
    },
  },
});

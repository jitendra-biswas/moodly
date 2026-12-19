import "server-only";

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { credentialsSchema } from "@/lib/auth-validation";
import { getPrismaClient } from "@/lib/prisma";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/password";

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: {
    signIn: "/sign-in",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email address", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (process.env.NEXT_PUBLIC_AUTH_ENABLED !== "true") return null;
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await getPrismaClient().user.findUnique({
          where: { email: parsed.data.email },
          include: { profile: true },
        });
        const passwordMatches = await verifyPassword(
          parsed.data.password,
          user?.passwordHash || DUMMY_PASSWORD_HASH,
        );

        if (!user || !passwordMatches) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.profile?.fullName || null,
          image: user.profile?.avatarUrl || null,
        };
      },
    }),
  ],
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { compare } from "bcryptjs";
import { db } from "@/lib/db";
import { loginInput } from "@/lib/validation";
import { allowAttempt, clientAddress } from "@/lib/throttle";

declare module "next-auth" {
  interface Session {
    user: { id: string; name?: string | null; email?: string | null; image?: string | null };
  }
}

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
const dummyHash = "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxULmJYxZPHESNz4vri1Gf/B/KS";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = loginInput.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const allowed = await allowAttempt("login-ip", clientAddress(request.headers), 75);
        if (!allowed || !await allowAttempt("login-email", email, 12)) return null;
        const user = await db.user.findUnique({ where: { email } });
        const valid = await compare(password, user?.passwordHash ?? dummyHash);
        if (!user?.passwordHash || !valid) return null;
        return { id: user.id, name: user.name, email: user.email, image: user.image };
      },
    }),
    ...(googleEnabled ? [Google] : []),
  ],
  callbacks: {
    signIn({ account, profile }) {
      return account?.provider !== "google" || profile?.email_verified === true;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      return session;
    },
  },
});

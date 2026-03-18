import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth from 'next-auth';

import { authConfig } from '@/lib/auth.config';
import { db } from '@/lib/db';

import { createHmac } from 'node:crypto';

function makeSupabaseJWT(userId: string, secret: string): string {
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
  ).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      role: 'authenticated',
      iat: now,
      exp: now + 3600,
    }),
  ).toString('base64url');
  const sig = createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  // Cast needed: our client is generated to a custom path, not @prisma/client
  // biome-ignore lint/suspicious/noExplicitAny: PrismaAdapter types expect @prisma/client
  adapter: PrismaAdapter(db as any),
  session: { strategy: 'database' },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'github' && profile?.id && user.id) {
        try {
          await db.user.update({
            where: { id: user.id },
            data: { githubId: String(profile.id) },
          });
        } catch (err) {
          console.error('[signIn] githubId update failed:', err);
          // Non-fatal — don't block sign-in
        }
      }
      return true;
    },
    session({ session, user }) {
      session.user.id = user.id;
      // PrismaAdapter fetches the full user row (include: { user: true }) so
      // custom fields like onboardingCompleted are already on `user` — no extra query needed.
      // biome-ignore lint/suspicious/noExplicitAny: user type from Auth.js omits custom fields
      session.user.onboardingCompleted =
        (user as any).onboardingCompleted ?? false;

      const secret = process.env.SUPABASE_JWT_SECRET;
      if (secret) {
        session.user.supabaseAccessToken = makeSupabaseJWT(user.id, secret);
      }

      return session;
    },
  },
});

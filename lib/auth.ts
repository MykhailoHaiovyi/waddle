import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth from 'next-auth';

import { authConfig } from '@/lib/auth.config';
import { db } from '@/lib/db';

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  // Cast needed: our client is generated to a custom path, not @prisma/client
  // biome-ignore lint/suspicious/noExplicitAny: PrismaAdapter types expect @prisma/client
  adapter: PrismaAdapter(db as any),
  session: { strategy: 'database' },
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      // PrismaAdapter fetches the full user row (include: { user: true }) so
      // custom fields like onboardingCompleted are already on `user` — no extra query needed.
      // biome-ignore lint/suspicious/noExplicitAny: user type from Auth.js omits custom fields
      session.user.onboardingCompleted =
        (user as any).onboardingCompleted ?? false;
      return session;
    },
  },
});

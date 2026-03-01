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
    async session({ session, user }) {
      session.user.id = user.id;
      const dbUser = await db.user.findUnique({
        where: { id: user.id },
        select: { onboardingCompleted: true },
      });
      session.user.onboardingCompleted = dbUser?.onboardingCompleted ?? false;
      return session;
    },
  },
});

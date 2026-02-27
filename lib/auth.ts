import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth from 'next-auth';
import { db } from '@/lib/db';
import { authConfig } from '@/lib/auth.config';

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  // Cast needed: our client is generated to a custom path, not @prisma/client
  // biome-ignore lint/suspicious/noExplicitAny: PrismaAdapter types expect @prisma/client
  adapter: PrismaAdapter(db as any),
  session: { strategy: 'database' },
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
});

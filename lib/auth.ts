import { cookies } from 'next/headers';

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
      // Guard account linking — prevent connecting a provider that belongs to another user
      try {
        const cookieStore = await cookies();
        const addingFor = cookieStore.get('add-account-for')?.value;
        if (addingFor) {
          cookieStore.delete('add-account-for');
          if (addingFor !== user.id) {
            // In Auth.js v5, user+account are written to the DB *after* the
            // signIn callback returns true. So at this point, user.id may not
            // exist yet. Check whether the OAuth account already exists instead.
            const addingForExists = await db.user.findUnique({
              where: { id: addingFor },
              select: { id: true },
            });

            if (
              addingForExists &&
              account?.provider &&
              account?.providerAccountId
            ) {
              const existingAccount = await db.account.findFirst({
                where: {
                  provider: account.provider,
                  providerAccountId: account.providerAccountId,
                },
                select: { userId: true },
              });

              if (!existingAccount) {
                // Account not yet in DB — Auth.js is about to create a ghost user
                // and link this account to them. Pre-create the account under the
                // intended user and abort the ghost sign-in.
                await db.account.create({
                  data: {
                    userId: addingFor,
                    type: account.type,
                    provider: account.provider,
                    providerAccountId: account.providerAccountId,
                    refresh_token: (account.refresh_token as string) ?? null,
                    access_token: (account.access_token as string) ?? null,
                    expires_at: (account.expires_at as number) ?? null,
                    token_type: (account.token_type as string) ?? null,
                    scope: (account.scope as string) ?? null,
                    id_token: (account.id_token as string) ?? null,
                    session_state: (account.session_state as string) ?? null,
                  },
                });
                // Backfill provider-specific fields that the normal flow would set
                const providerData: { githubId?: string; googleId?: string } =
                  {};
                if (account.provider === 'github' && profile?.id)
                  providerData.githubId = String(profile.id);
                if (account.provider === 'google' && profile?.sub)
                  providerData.googleId = String(profile.sub);

                if (Object.keys(providerData).length > 0) {
                  await db.user
                    .update({ where: { id: addingFor }, data: providerData })
                    .catch(() => {});
                }
                // Backfill email only if missing (prevents Resend duplicate accounts)
                if (user.email) {
                  await db.user
                    .updateMany({
                      where: { id: addingFor, email: null },
                      data: { email: user.email },
                    })
                    .catch(() => {});
                }
                return '/account-preferences';
              }

              if (existingAccount.userId === addingFor) {
                // Already linked to this user (e.g. concurrent request) — no-op
                return '/account-preferences';
              }
            }

            return '/account-preferences?error=AccountAlreadyLinked';
          }
        }
      } catch {
        // cookies() unavailable outside request context — safe to ignore
      }

      if (account?.provider === 'github' && profile?.id && user.id) {
        await db.user
          .update({
            where: { id: user.id },
            data: {
              githubId: String(profile.id),
              // Backfill email if missing so Resend can find this user later
              ...(profile.email && !user.email
                ? { email: String(profile.email) }
                : {}),
            },
          })
          .catch((err) =>
            console.error('[signIn] githubId update failed:', err),
          );
      }
      if (account?.provider === 'google' && profile?.sub && user.id) {
        await db.user
          .update({
            where: { id: user.id },
            data: {
              googleId: String(profile.sub),
              // Google always provides email — backfill if missing
              ...(profile.email && !user.email
                ? { email: String(profile.email) }
                : {}),
            },
          })
          .catch((err) =>
            console.error('[signIn] googleId update failed:', err),
          );
      }
      return true;
    },
    session({ session, user }) {
      session.user.id = user.id;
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

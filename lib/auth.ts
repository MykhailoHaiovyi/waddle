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
              // Attempt to create the account record atomically. If a concurrent
              // request already created it (P2002), read back to check ownership
              // instead of doing a findFirst-then-create which has a TOCTOU gap.
              let createSucceeded = false;
              try {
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
                createSucceeded = true;
              } catch (err) {
                const code = (err as { code?: string })?.code;
                if (code !== 'P2002') throw err; // unexpected — bubble to outer catch
                // Account already exists — check who owns it
                const linked = await db.account.findFirst({
                  where: {
                    provider: account.provider,
                    providerAccountId: account.providerAccountId,
                  },
                  select: { userId: true },
                });
                if (linked?.userId !== addingFor) {
                  return '/account-preferences?error=AccountAlreadyLinked';
                }
                // Already linked to addingFor (concurrent request) — no-op, fall through
              }

              if (createSucceeded) {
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
                // Auth.js v5 still writes the ghost User row even when the callback
                // returns a redirect string. Delete it if it exists and has no accounts.
                if (user.id) {
                  await db.user
                    .deleteMany({
                      where: { id: user.id, accounts: { none: {} } },
                    })
                    .catch(() => {});
                }
              }

              return '/account-preferences';
            }
          }
        }
      } catch {
        // cookies() unavailable outside request context — safe to ignore
      }

      // Block sign-in when the provider's email already belongs to a different account.
      // Direct them to sign in with their original method and link from Account Preferences.
      if (user.email && account?.provider && account.provider !== 'resend') {
        const collision = await db.user.findFirst({
          where: { email: user.email, NOT: { id: user.id ?? '' } },
          select: { id: true },
        });
        if (collision) return '/?error=AccountExistsWithDifferentProvider';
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
  events: {
    async linkAccount({ user, account, profile }) {
      // biome-ignore lint/suspicious/noExplicitAny: profile is the raw OAuth payload, not typed by Auth.js
      const p = profile as any;

      if (account.provider === 'google') {
        // linkAccount fires after the user + account are committed — user.id is guaranteed.
        // Google always provides verified emails, so set emailVerified unconditionally.
        await db.user
          .update({
            where: { id: user.id },
            data: {
              emailVerified: new Date(),
              ...(p?.sub ? { googleId: String(p.sub) } : {}),
              ...(p?.email && !user.email ? { email: String(p.email) } : {}),
            },
          })
          .catch((err) =>
            console.error('[linkAccount] google update failed:', err),
          );
      }

      if (account.provider === 'github') {
        await db.user
          .update({
            where: { id: user.id },
            data: {
              ...(p?.id ? { githubId: String(p.id) } : {}),
              ...(p?.email && !user.email ? { email: String(p.email) } : {}),
            },
          })
          .catch((err) =>
            console.error('[linkAccount] github update failed:', err),
          );
      }
    },
  },
});

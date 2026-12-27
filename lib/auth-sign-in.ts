import { cookies } from 'next/headers';

import type { Account, Profile, User } from 'next-auth';

import { db } from '@/lib/db';
import { LINK_COOKIE, verifyLinkToken } from '@/lib/link-account-token';

type CookieStore = Awaited<ReturnType<typeof cookies>>;

type SignInParams = {
  user: User;
  account?: Account | null;
  profile?: Profile;
};

const SESSION_COOKIES = [
  '__Secure-authjs.session-token',
  'authjs.session-token',
];

export async function getCurrentSessionUserId(
  cookieStore: CookieStore,
): Promise<string | null> {
  let sessionToken: string | undefined;
  for (const name of SESSION_COOKIES) {
    sessionToken = cookieStore.get(name)?.value;
    if (sessionToken) break;
  }
  if (!sessionToken) return null;

  const session = await db.session.findUnique({
    where: { sessionToken },
    select: { userId: true, expires: true },
  });
  if (!session || session.expires <= new Date()) return null;
  return session.userId;
}

async function handleLink(
  cookieStore: CookieStore,
  raw: string,
  { user, account, profile }: SignInParams,
): Promise<string> {
  const currentUserId = await getCurrentSessionUserId(cookieStore);
  if (!currentUserId) return '/?error=LinkFailed';

  const addingFor = verifyLinkToken(raw, currentUserId);
  if (!addingFor) return '/account-preferences?error=LinkFailed';

  if (!account?.provider || !account.providerAccountId) {
    return '/account-preferences?error=LinkFailed';
  }

  // OAuth account already belongs to this user — nothing to do
  if (user.id === addingFor) return '/account-preferences';

  // Create atomically; on P2002 read back ownership (avoids a TOCTOU gap).
  // Note: returning a redirect string from signIn means Auth.js never runs
  // createUser/linkAccount, so no ghost User row is written.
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
    if (code !== 'P2002') throw err;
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
  }

  if (createSucceeded) {
    const providerData: { githubId?: string; googleId?: string } = {};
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
  }

  return '/account-preferences';
}

export async function signInCallback({
  user,
  account,
  profile,
}: SignInParams): Promise<boolean | string> {
  let cookieStore: CookieStore | null = null;
  try {
    cookieStore = await cookies();
  } catch {
    // no request context
  }

  const raw = cookieStore?.get(LINK_COOKIE)?.value;
  if (cookieStore && raw) {
    // Fail closed: once the link cookie is present, never fall through to a normal sign-in
    try {
      cookieStore.delete(LINK_COOKIE);
      return await handleLink(cookieStore, raw, { user, account, profile });
    } catch (err) {
      console.error('[signIn] account link failed:', err);
      return '/account-preferences?error=LinkFailed';
    }
  }

  // Block sign-in when the provider's email already belongs to a different account.
  if (user.email && account?.provider && account.provider !== 'resend') {
    const collision = await db.user.findFirst({
      where: { email: user.email, NOT: { id: user.id ?? '' } },
      select: { id: true },
    });
    if (collision) return '/?error=AccountExistsWithDifferentProvider';
  }

  return true;
}

'use server';

import { cookies } from 'next/headers';

import { auth, signIn } from '@/lib/auth';
import { db } from '@/lib/db';

export async function getLinkedAccounts() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  const [accounts, user] = await Promise.all([
    db.account.findMany({
      where: { userId: session.user.id },
      select: { id: true, provider: true },
    }),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { email: true },
    }),
  ]);

  return { accounts, hasEmail: !!user?.email };
}

export async function removeAccount(accountId: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  const [count, user] = await Promise.all([
    db.account.count({ where: { userId: session.user.id } }),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { email: true },
    }),
  ]);
  if (count <= 1 && !user?.email)
    throw new Error('Cannot remove your only login method');

  await db.account.delete({
    where: { id: accountId, userId: session.user.id },
  });
}

export async function addLoginMethod(provider: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  const cookieStore = await cookies();
  cookieStore.set('add-account-for', session.user.id, {
    httpOnly: true,
    path: '/',
    maxAge: 60 * 10,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  await signIn(provider, { redirectTo: '/account-preferences' });
}

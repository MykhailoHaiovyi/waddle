'use server';

import { auth } from '@/lib/auth';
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

  const count = await db.account.count({ where: { userId: session.user.id } });
  if (count <= 1) throw new Error('Cannot remove your only login method');

  await db.account.delete({
    where: { id: accountId, userId: session.user.id },
  });
}

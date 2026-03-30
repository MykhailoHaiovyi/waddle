import { db } from '@/lib/db';

export async function canEmailUser(
  userId: string,
): Promise<{ email: string } | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, emailNotifications: true },
  });

  if (!user?.email || !user.emailNotifications) return null;

  return { email: user.email };
}

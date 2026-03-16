'use server';

import { revalidatePath } from 'next/cache';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

import type { Notification } from '@/types';

export async function getNotifications(): Promise<Notification[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const rows = await db.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  return rows.map((n) => ({
    ...n,
    createdAt: n.createdAt.toISOString(),
    relatedId: n.relatedId ?? null,
  }));
}

export async function markAsRead(notificationId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  await db.notification.update({
    where: { id: notificationId, userId: session.user.id },
    data: { read: true },
  });

  revalidatePath('/', 'layout');
}

export async function markAllAsRead(): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  await db.notification.updateMany({
    where: { userId: session.user.id, read: false },
    data: { read: true },
  });

  revalidatePath('/', 'layout');
}

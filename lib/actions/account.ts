'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { Resend } from 'resend';
import { z } from 'zod';

import { auth, signIn } from '@/lib/auth';
import { db } from '@/lib/db';

import { createHmac, randomBytes } from 'node:crypto';

const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET) throw new Error('AUTH_SECRET env var is not set');

const resend = new Resend(process.env.AUTH_RESEND_KEY);

function signToken(raw: string): string {
  return createHmac('sha256', AUTH_SECRET as string)
    .update(raw)
    .digest('hex');
}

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
      select: { email: true, emailVerified: true },
    }),
  ]);

  return {
    accounts,
    hasEmail: !!(user?.email && user.emailVerified),
    emailManagedByOAuth: accounts.some(
      (a) => a.provider === 'google' || a.provider === 'github',
    ),
  };
}

export async function removeAccount(accountId: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  await db.$transaction(async (tx) => {
    const [count, user] = await Promise.all([
      tx.account.count({ where: { userId: session.user.id } }),
      tx.user.findUnique({
        where: { id: session.user.id },
        select: { email: true, emailVerified: true },
      }),
    ]);
    if (count <= 1 && !(user?.email && user.emailVerified))
      throw new Error('Cannot remove your only login method');

    await tx.account.delete({
      where: { id: accountId, userId: session.user.id },
    });
  });
}

export async function removeEmail() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  await db.$transaction(async (tx) => {
    const [count, oauthAccount] = await Promise.all([
      tx.account.count({ where: { userId: session.user.id } }),
      tx.account.findFirst({
        where: {
          userId: session.user.id,
          provider: { in: ['google', 'github'] },
        },
        select: { provider: true },
      }),
    ]);
    if (count === 0) throw new Error('Cannot remove your only login method');
    if (oauthAccount)
      throw new Error(
        `Email is managed by your ${oauthAccount.provider === 'google' ? 'Google' : 'GitHub'} account`,
      );

    await tx.user.update({
      where: { id: session.user.id },
      data: { email: null, emailVerified: null },
    });
  });
}

// Validate, check conflicts, store signed token, send verification email directly.
export async function prepareEmailLink(email: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  const parsed = z.email().safeParse(email);
  if (!parsed.success) throw new Error('Invalid email address');

  const conflict = await db.user.findFirst({
    where: { email: parsed.data, NOT: { id: session.user.id } },
    select: { id: true },
  });
  if (conflict) return parsed.data; // neutral — don't reveal whether email is taken

  const existing = await db.pendingEmailLink.findUnique({
    where: { userId: session.user.id },
  });
  if (existing && existing.expiresAt > new Date(Date.now() + 59 * 60 * 1000)) {
    return parsed.data; // sent less than 60s ago — skip resend
  }

  const raw = randomBytes(32).toString('hex');
  const token = signToken(raw);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await db.pendingEmailLink.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id, email: parsed.data, token, expiresAt },
    update: { email: parsed.data, token, expiresAt },
  });

  const verifyUrl = `${process.env.AUTH_URL}/api/auth/verify-email-link?token=${raw}`;
  await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: parsed.data,
    subject: 'Verify your email — PairWaddle',
    html: `<p>Click below to add this email to your PairWaddle account. The link expires in 1 hour.</p>
           <p><a href="${verifyUrl}">${verifyUrl}</a></p>
           <p>If you didn't request this, ignore this email.</p>`,
  });

  return parsed.data;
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

export async function confirmEmailLink(raw: string) {
  const token = signToken(raw);
  const pending = await db.pendingEmailLink.findUnique({ where: { token } });

  if (!pending || pending.expiresAt < new Date())
    redirect('/account-preferences?error=LinkExpired');

  await db.$transaction([
    db.user.update({
      where: { id: pending.userId },
      data: { email: pending.email, emailVerified: new Date() },
    }),
    db.pendingEmailLink.delete({ where: { token } }),
  ]);

  redirect('/account-preferences');
}

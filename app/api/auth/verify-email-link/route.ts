import { createHmac } from 'node:crypto';

import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/lib/db';

const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET) throw new Error('AUTH_SECRET env var is not set');

function signToken(raw: string): string {
  return createHmac('sha256', AUTH_SECRET as string).update(raw).digest('hex');
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('token');
  if (!raw)
    return NextResponse.redirect(new URL('/account-preferences?error=InvalidLink', req.url));

  const token = signToken(raw);
  const pending = await db.pendingEmailLink.findUnique({ where: { token } });

  if (!pending || pending.expiresAt < new Date())
    return NextResponse.redirect(new URL('/account-preferences?error=LinkExpired', req.url));

  await db.$transaction([
    db.user.update({
      where: { id: pending.userId },
      data: { email: pending.email, emailVerified: new Date() },
    }),
    db.pendingEmailLink.delete({ where: { token } }),
  ]);

  return NextResponse.redirect(new URL('/account-preferences', req.url));
}

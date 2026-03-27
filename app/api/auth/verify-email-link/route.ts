import { createHmac } from 'node:crypto';

import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/lib/db';

const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET) throw new Error('AUTH_SECRET env var is not set');

function signToken(raw: string): string {
  return createHmac('sha256', AUTH_SECRET as string).update(raw).digest('hex');
}

// GET only validates the token and hands off to the confirmation page.
// No DB writes here — link prefetchers (Gmail, Slack, etc.) auto-fetch
// email links and would consume the token before the user clicks it.
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('token');
  if (!raw)
    return NextResponse.redirect(new URL('/account-preferences?error=InvalidLink', req.url));

  const token = signToken(raw);
  const pending = await db.pendingEmailLink.findUnique({ where: { token } });

  if (!pending || pending.expiresAt < new Date())
    return NextResponse.redirect(new URL('/account-preferences?error=LinkExpired', req.url));

  return NextResponse.redirect(new URL(`/verify-email?token=${encodeURIComponent(raw)}`, req.url));
}

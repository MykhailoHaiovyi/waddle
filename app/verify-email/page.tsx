import { createHmac } from 'node:crypto';
import { redirect } from 'next/navigation';

import { Mail } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { db } from '@/lib/db';
import { confirmEmailLink } from '@/lib/actions/account';

const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET) throw new Error('AUTH_SECRET env var is not set');

function signToken(raw: string): string {
  return createHmac('sha256', AUTH_SECRET as string).update(raw).digest('hex');
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token: raw } = await searchParams;
  if (!raw) redirect('/account-preferences?error=InvalidLink');

  const token = signToken(raw);
  const pending = await db.pendingEmailLink.findUnique({
    where: { token },
    select: { email: true, expiresAt: true },
  });

  if (!pending || pending.expiresAt < new Date()) {
    redirect('/account-preferences?error=LinkExpired');
  }

  const action = confirmEmailLink.bind(null, raw);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-8 text-center">
      <div className="flex flex-col items-center gap-4 max-w-xs">
        <div className="flex size-14 items-center justify-center rounded-full bg-surface border border-border">
          <Mail className="size-6 text-teal" />
        </div>

        <h1 className="text-xl font-semibold text-foreground">Confirm your email</h1>

        <p className="text-sm text-text-dim leading-relaxed">
          Click below to add{' '}
          <span className="font-medium text-foreground">{pending.email}</span>{' '}
          to your account.
        </p>

        <form action={action} className="w-full">
          <Button type="submit" className="w-full">
            Confirm email address
          </Button>
        </form>
      </div>
    </main>
  );
}

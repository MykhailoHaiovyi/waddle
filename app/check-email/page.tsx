import Link from 'next/link';

import { Mail } from 'lucide-react';

export default function CheckEmailPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-8 text-center">
      <div className="flex flex-col items-center gap-4 max-w-xs">
        <div className="flex size-14 items-center justify-center rounded-full bg-surface border border-border">
          <Mail className="size-6 text-teal" />
        </div>

        <h1 className="text-xl font-semibold text-foreground">Check your email</h1>

        <p className="text-sm text-text-dim leading-relaxed">
          We sent you a magic link. Click it to sign in — it expires in 1 hour.
        </p>

        <p className="text-[0.6875rem] text-text-muted">
          Didn't get it? Check your spam folder or{' '}
          <Link href="/" className="underline hover:text-text-dim">
            go back and try again
          </Link>
          .
        </p>
      </div>
    </main>
  );
}

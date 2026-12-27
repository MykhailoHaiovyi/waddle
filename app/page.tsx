import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { auth } from '@/lib/auth';
import { FeatureList } from '@/components/landing/feature-list';
import { Hero } from '@/components/landing/hero';
import { LoginOptions } from '@/components/landing/login-options';

export const metadata: Metadata = {
  title: 'PairWaddle — Find your coding accountability partner',
  description:
    'Match with a developer who shares your goals, timezone, and tech stack. Stay accountable, build more.',
};

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user) redirect('/dashboard');
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-8 pb-12 text-center">
      <Hero />
      <FeatureList />
      {error === 'AccountExistsWithDifferentProvider' && (
        <p className="mb-1 max-w-xs text-sm text-coral">
          An account with that email already exists. Sign in with your original
          method, then link additional providers from Account Preferences.
        </p>
      )}
      {(error === 'Configuration' || error === 'OAuthCallbackError') && (
        <p className="mb-1 max-w-xs text-sm text-text-muted">
          Sign-in was cancelled or failed. Please try again.
        </p>
      )}
      {error === 'LinkFailed' && (
        <p className="mb-1 max-w-xs text-sm text-coral">
          Your session expired while linking an account. Sign in and try again.
        </p>
      )}
      {error === 'InvalidEmail' && (
        <p className="mb-1 max-w-xs text-sm text-coral">
          Please enter a valid email address.
        </p>
      )}
      <LoginOptions />
      <p className="mt-4 text-[0.6875rem] text-text-muted">
        Free to start · No credit card required
      </p>
      <p className="mt-2 text-[0.6875rem] text-text-muted">
        We only use your account to verify your identity — no access to your code or repositories.
      </p>
    </main>
  );
}

'use client';

import { useEffect } from 'react';

import { toast } from 'sonner';

import { Skeleton } from '@/components/ui/skeleton';

import { useLinkedAccounts } from '@/hooks/profile/use-linked-accounts';

import { LoginMethodRow } from './login-method-row';
import { ALL_PROVIDERS } from './provider-icon';

function LoginMethodsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-4 rounded" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="h-7 w-14 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function LoginMethodsSection({ error }: { error?: string }) {
  const { data, isLoading } = useLinkedAccounts();

  useEffect(() => {
    if (error === 'AccountAlreadyLinked') {
      const id = setTimeout(() => {
        toast.error('That account is already linked to a different user.');
      }, 100);
      return () => clearTimeout(id);
    }
    if (error === 'LinkFailed') {
      const id = setTimeout(() => {
        toast.error("Couldn't link that account. Please try again.");
      }, 100);
      return () => clearTimeout(id);
    }
  }, [error]);

  const accountByProvider = Object.fromEntries(
    (data?.accounts ?? []).map((a) => [a.provider, a.id]),
  );
  const oauthCount = (data?.accounts ?? []).length;
  const isOnly = oauthCount <= 1 && !data?.hasEmail;
  const emailIsOnly = oauthCount === 0;
  const emailManagedByOAuth = data?.emailManagedByOAuth ?? false;

  const isLinked = (provider: (typeof ALL_PROVIDERS)[number]) =>
    provider === 'resend'
      ? (data?.hasEmail ?? false)
      : provider in accountByProvider;

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h2 className="mb-4 text-sm font-medium text-foreground">
        Login methods
      </h2>

      {isLoading ? (
        <LoginMethodsSkeleton />
      ) : (
        <div className="flex flex-col gap-3">
          {ALL_PROVIDERS.map((provider) => (
            <LoginMethodRow
              key={provider}
              provider={provider}
              accountId={accountByProvider[provider] ?? null}
              linked={isLinked(provider)}
              isOnly={provider === 'resend' ? emailIsOnly : isOnly}
              isManaged={provider === 'resend' ? emailManagedByOAuth : false}
            />
          ))}
        </div>
      )}

      {!isLoading && (isOnly || emailIsOnly) && (
        <p className="mt-4 text-[0.6875rem] text-text-muted">
          Add another login method before removing the current one.
        </p>
      )}
    </div>
  );
}

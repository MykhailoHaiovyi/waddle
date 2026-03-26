import { Mail } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { getLinkedAccounts, removeAccount } from '@/lib/actions/account';
import { signIn } from '@/lib/auth';

const ALL_PROVIDERS = ['github', 'google', 'resend'] as const;
type Provider = (typeof ALL_PROVIDERS)[number];

const PROVIDER_LABELS: Record<Provider, string> = {
  github: 'GitHub',
  google: 'Google',
  resend: 'Email (magic link)',
};

function ProviderIcon({ provider }: { provider: Provider }) {
  if (provider === 'github') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        className="size-4 shrink-0"
      >
        <title>GitHub</title>
        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
      </svg>
    );
  }
  if (provider === 'google') {
    return (
      <svg
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        className="size-4 shrink-0"
      >
        <title>Google</title>
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          fill="#EA4335"
        />
      </svg>
    );
  }
  return <Mail className="size-4 shrink-0 text-text-dim" />;
}

export async function LoginMethodsSection() {
  const { accounts } = await getLinkedAccounts();

  const linkedProviders = new Set(accounts.map((a) => a.provider));
  const isOnly = accounts.length === 1;

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h2 className="mb-4 text-sm font-medium text-foreground">
        Login methods
      </h2>

      <div className="flex flex-col gap-3">
        {ALL_PROVIDERS.map((provider) => {
          const linked = linkedProviders.has(provider);
          const account = accounts.find((a) => a.provider === provider);

          return (
            <div
              key={provider}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <ProviderIcon provider={provider} />
                <span className="text-sm text-foreground">
                  {PROVIDER_LABELS[provider]}
                </span>
                {linked && (
                  <Badge
                    variant="secondary"
                    className="text-[0.6875rem] px-1.5 py-0"
                  >
                    Connected
                  </Badge>
                )}
              </div>

              {linked && account ? (
                <form
                  action={async () => {
                    'use server';
                    await removeAccount(account.id);
                  }}
                >
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    disabled={isOnly}
                    className="h-7 text-[0.75rem] text-text-muted hover:text-coral disabled:opacity-40"
                    title={
                      isOnly
                        ? 'Cannot remove your only login method'
                        : undefined
                    }
                  >
                    Remove
                  </Button>
                </form>
              ) : (
                <form
                  action={async () => {
                    'use server';
                    await signIn(provider === 'resend' ? 'resend' : provider, {
                      redirectTo: '/profile',
                    });
                  }}
                >
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[0.75rem] text-text-muted hover:text-foreground"
                  >
                    Add
                  </Button>
                </form>
              )}
            </div>
          );
        })}
      </div>

      {isOnly && (
        <p className="mt-4 text-[0.6875rem] text-text-muted">
          Add another login method before removing the current one.
        </p>
      )}
    </div>
  );
}

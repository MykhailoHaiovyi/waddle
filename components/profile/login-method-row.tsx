'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { useInvalidate } from '@/hooks/use-invalidate';

import { addLoginMethod, removeAccount } from '@/lib/actions/account';

import type { Provider } from './provider-icon';
import { PROVIDER_LABELS, ProviderIcon } from './provider-icon';

type Props = {
  provider: Provider;
  accountId: string | null;
  isOnly: boolean;
};

export function LoginMethodRow({ provider, accountId, isOnly }: Props) {
  const invalidate = useInvalidate();
  const linked = accountId !== null;

  const handleRemove = async () => {
    if (!accountId) return;
    await removeAccount(accountId);
    await invalidate.linkedAccounts();
  };

  const handleAdd = async () => {
    await addLoginMethod(provider);
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <ProviderIcon provider={provider} />
        <span className="text-sm text-foreground">
          {PROVIDER_LABELS[provider]}
        </span>
        {linked && (
          <Badge variant="secondary" className="px-1.5 py-0 text-[0.6875rem]">
            Connected
          </Badge>
        )}
      </div>

      {linked ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isOnly}
          onClick={handleRemove}
          className="h-7 text-[0.75rem] text-text-muted hover:text-coral disabled:opacity-40"
          title={isOnly ? 'Cannot remove your only login method' : undefined}
        >
          Remove
        </Button>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleAdd}
          className="h-7 text-[0.75rem] text-text-muted hover:text-foreground"
        >
          Add
        </Button>
      )}
    </div>
  );
}

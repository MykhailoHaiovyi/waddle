'use client';

import { useEffect, useState } from 'react';

import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { usePwaInstall } from '@/hooks/ui/use-pwa-install';

import { STORAGE_KEYS } from '@/lib/constants';

export function InstallHint() {
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const { canInstall, install, installed } = usePwaInstall();

  useEffect(() => {
    if (installed) {
      setVisible(false);
      return;
    }

    const dismissed =
      localStorage.getItem(STORAGE_KEYS.pwaHintDismissed) === 'true';
    if (dismissed) return;

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isPwa = window.matchMedia('(display-mode: standalone)').matches;

    if (!isPwa && (ios || canInstall)) {
      setIsIos(ios);
      setVisible(true);
    }
  }, [installed, canInstall]);

  function dismiss() {
    localStorage.setItem(STORAGE_KEYS.pwaHintDismissed, 'true');
    setVisible(false);
  }

  async function handleInstall() {
    await install();
  }

  if (!visible) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-border bg-teal-bg px-4 py-3 text-sm">
      <p className="text-text-dim">
        {isIos
          ? 'Add PairWaddle to your Home Screen — tap Share → Add to Home Screen'
          : 'Add PairWaddle to your Home Screen for the best experience'}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        {canInstall && (
          <Button size="sm" onClick={handleInstall}>
            Install
          </Button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="text-text-muted hover:text-foreground"
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

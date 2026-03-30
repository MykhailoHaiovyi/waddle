'use client';

import { useEffect, useState } from 'react';

import { X } from 'lucide-react';

import { STORAGE_KEYS } from '@/lib/constants';

export function InstallHint() {
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const dismissed =
      localStorage.getItem(STORAGE_KEYS.pwaHintDismissed) === 'true';
    if (dismissed) return;

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const android = /android/i.test(navigator.userAgent);
    const isMobile = ios || android;
    const isPwa = window.matchMedia('(display-mode: standalone)').matches;

    if (isMobile && !isPwa) {
      setIsIos(ios);
      setVisible(true);
    }
  }, []);

  function dismiss() {
    localStorage.setItem(STORAGE_KEYS.pwaHintDismissed, 'true');
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-border bg-teal-bg px-4 py-3 text-sm">
      <p className="text-text-dim">
        {isIos
          ? 'Add PairWaddle to your Home Screen — tap Share → Add to Home Screen'
          : 'Add PairWaddle to your Home Screen for the best experience'}
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="shrink-0 text-text-muted hover:text-foreground"
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>
    </div>
  );
}

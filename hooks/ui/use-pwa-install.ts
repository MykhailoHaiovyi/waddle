'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Module-level capture — registers as soon as this module loads (before React
// hydrates), so the event isn't missed on returning visits when the SW is
// already active and Chrome fires beforeinstallprompt early.
let _cached: BeforeInstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    _cached = e as BeforeInstallPromptEvent;
  });
}

export function usePwaInstall() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(
    _cached,
  );
  const [installed, setInstalled] = useState(false);

  // Sync in case the event fired between module load and component mount
  useEffect(() => {
    if (_cached) setPrompt(_cached);
  }, []);

  useEffect(() => {
    function onBeforeInstall(e: Event) {
      e.preventDefault();
      _cached = e as BeforeInstallPromptEvent;
      setPrompt(_cached);
    }

    function onInstalled() {
      _cached = null;
      setInstalled(true);
      setPrompt(null);
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') {
      _cached = null;
      setPrompt(null);
    }
  }

  return { canInstall: !!prompt, install, installed };
}

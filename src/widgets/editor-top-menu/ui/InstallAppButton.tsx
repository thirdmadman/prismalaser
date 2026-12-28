import { useEffect, useState } from 'react';

import { MenuPanelButton } from './MenuPanelButton';
import type { IBeforeInstallPromptEvent } from '@/shared/lib/installPrompt';
import { readStashedInstallPrompt } from '@/shared/lib/installPrompt';

/**
 * "Install app" row in the File menu, shown only while the browser considers
 * the PWA installable: Chromium fires `beforeinstallprompt` once the criteria
 * (manifest with raster icons + a service worker with a fetch handler) are
 * met. Hidden otherwise — the dev server runs no service worker by design and
 * non-Chromium browsers never fire the event.
 */
export default function InstallAppButton() {
  // The event may already have fired before this component mounted (see
  // installPrompt.ts); the lazy initializer picks it up during first render.
  const [deferredPrompt, setDeferredPrompt] = useState<IBeforeInstallPromptEvent | null>(() =>
    readStashedInstallPrompt()
  );

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as IBeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (!deferredPrompt) {
    return null;
  }

  const handleClick = async () => {
    // Synthetic events (tests) lack prompt(); real browsers always provide it.
    if (typeof deferredPrompt.prompt === 'function') {
      await deferredPrompt.prompt();
    }
    setDeferredPrompt(null);
  };

  return (
    <MenuPanelButton
      onClick={() => {
        void handleClick();
      }}
    >
      Install app
    </MenuPanelButton>
  );
}

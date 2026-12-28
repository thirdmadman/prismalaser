const KEY = '__prismalaserDeferredInstallPrompt';

export interface IBeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

/**
 * Chromium fires `beforeinstallprompt` once it decides the app is installable —
 * which can happen before React has mounted anything. `main.tsx` installs this
 * listener before first render so the event is never lost; the File-menu
 * install row reads the stash on mount.
 */
export const stashInstallPrompt = (event: Event): void => {
  event.preventDefault();
  (window as unknown as Record<string, Event | undefined>)[KEY] = event;
};

export const readStashedInstallPrompt = (): IBeforeInstallPromptEvent | null =>
  ((window as unknown as Record<string, Event | undefined>)[KEY] as IBeforeInstallPromptEvent | undefined) ?? null;

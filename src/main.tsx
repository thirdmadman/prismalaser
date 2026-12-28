/// <reference types="vite-plugin-pwa/client" />
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { registerSW } from 'virtual:pwa-register';

import App from '@/app/App';
import { installGoogleTagManager } from '@/app/googleTagManager';
import { StoreProvider } from '@/app/StoreProvider';
import ThemeProvider from '@/app/ThemeProvider';
import { stashInstallPrompt } from '@/shared/lib/installPrompt';

// Layer-order constraint: tailwind.css declares the @layer order (theme, base,
// xyflow, components, utilities) that React Flow 13's styles depend on, so it
// MUST stay the first CSS import, before @xyflow/react/dist/style.css.
import './app/tailwind.css';
import '@xyflow/react/dist/style.css';

// GTM parity with the old <GoogleTagManager> in RootLayout: injected only for
// production builds with VITE_GTM_ID set (see googleTagManager.ts).
installGoogleTagManager();

// PWA service worker (vite-plugin-pwa, registerType autoUpdate). Disabled in
// dev (plugin default), so only production builds get an SW.
registerSW({ immediate: true });

// beforeinstallprompt can fire before React mounts; stash it here (pre-render)
// so the File-menu install row can pick it up on mount instead of missing it.
window.addEventListener('beforeinstallprompt', stashInstallPrompt);

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element #root not found — index.html is missing <div id="root">.');
}

createRoot(root).render(
  <StoreProvider>
    <ThemeProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ThemeProvider>
  </StoreProvider>
);

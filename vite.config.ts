import react from '@vitejs/plugin-react';
import { URL, fileURLToPath } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// The Prisma WASM binary is served from public/ and fetched at runtime
// (src/shared/lib/prismaWasm/client.ts); the vendored glue is a plain ESM
// module, so no special Vite plugin is required for it. Tailwind runs through
// postcss.config.mjs (@tailwindcss/postcss), which Vite reads natively.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'img/logo.svg'],
      manifest: {
        name: 'Prismalaser',
        short_name: 'Prismalaser',
        description: 'Visualise, edit and validate Prisma schemas entirely in your browser.',
        theme_color: '#1e1e1e',
        background_color: '#1e1e1e',
        display: 'standalone',
        start_url: '/',
        // Raster icons are required for Chromium's install criteria — a
        // scalable SVG alone is not reliably accepted. Regenerated from the
        // brand logo with: npx pwa-assets-generator -p minimal public/img/logo.svg
        icons: [
          { src: '/img/pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: '/img/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/img/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: '/img/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Opt-in service worker in dev (`VITE_PWA_DEV=1 npm run dev`) so the
      // install affordance can be tested without a production build; plain
      // dev stays SW-free to keep HMR cache-fresh.
      devOptions: {
        enabled: process.env.VITE_PWA_DEV === '1',
      },
      workbox: {
        // The wasm binary is deliberately NOT precached: nginx serves it with a
        // one-year non-immutable cache, and a precached snapshot could outlive
        // a release (stale binary against freshly bundled glue — the exact
        // failure the nginx.conf comment warns about). The runtime route below
        // keeps it offline-available but always revalidated over the network.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json,woff2}'],
        // Monaco's full entry emits language workers we never register (only the
        // base editor.worker is used) — precaching ~9 MB of dead chunks into
        // every install would be waste; they stay plain static files.
        globIgnores: [
          '**/assets/ts.worker-*.js',
          '**/assets/css.worker-*.js',
          '**/assets/html.worker-*.js',
          '**/assets/json.worker-*.js',
        ],
        // Above workbox's 2 MiB default so the lazy editor chunk (4.2 MB) — core
        // functionality — is precached for offline use.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname === '/prisma_schema_build_bg.wasm',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'prisma-wasm',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      // Mirrors the "@/*" -> "./src/*" paths in tsconfig.json.
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Pure-logic unit tests (position parsers, validate pure helpers).
    // No DOM needed, hence node; scoped to src so the untracked spike is
    // never picked up by the default include glob.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});

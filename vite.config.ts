import react from '@vitejs/plugin-react';
import { URL, fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The Prisma WASM binary is served from public/ and fetched at runtime
// (src/shared/lib/prismaWasm/client.ts); the vendored glue is a plain ESM
// module, so no special Vite plugin is required for it. Tailwind runs through
// postcss.config.mjs (@tailwindcss/postcss), which Vite reads natively.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Mirrors the "@/*" -> "./src/*" paths in tsconfig.json.
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});

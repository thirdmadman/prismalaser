import prismaWasm from './prisma-schema-wasm.js';

// The wasm binary is copied into public/ by scripts/vendor-glue.mjs and fetched
// once at runtime; every wrapper awaits initPrismaWasm() before calling the glue.
const WASM_URL = '/prisma_schema_build_bg.wasm';

const boot = async (): Promise<void> => {
  const response = await fetch(WASM_URL);
  if (!response.ok) throw new Error(`fetch ${WASM_URL} failed: ${String(response.status)}`);
  const bytes = await response.arrayBuffer();
  prismaWasm.init(bytes);
};

let initPromise: Promise<void> | null = null;

/**
 * Boots the vendored Prisma WASM engine: fetches the wasm binary and calls
 * glue.init(bytes). The boot promise is memoized so concurrent callers share
 * one boot; if a boot fails the memo is cleared so the next call can retry
 * (a transient fetch failure must not permanently disable validation).
 */
export const initPrismaWasm = (): Promise<void> => {
  initPromise ??= boot().catch((error: unknown) => {
    initPromise = null;
    throw error;
  });
  return initPromise;
};

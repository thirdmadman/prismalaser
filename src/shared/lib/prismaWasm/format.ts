import { initPrismaWasm } from './client';
import prismaWasm from './prisma-schema-wasm.js';

// Single-shape format convention (prisma-wasm-test/HANDOFF.md §4.2): glue.format
// takes JSON.stringify(schemaText) + a DocumentFormattingParams JSON and returns
// plain text. The uri is inert for the Single shape (there is no file to
// resolve — compare-format.mjs uses 'file:/dev/null' with identical output), but
// must be present; 'file:///schema.prisma' matches the spike (main.ts:38).
const FORMAT_PARAMS = JSON.stringify({
  textDocument: { uri: 'file:///schema.prisma' },
  options: { tabSize: 2, insertSpaces: true },
});

/**
 * Formats a schema with the client-side WASM engine — the same formatter the
 * server /api/format route runs (parity proven by scripts/compare-format.mjs
 * and re-checked per corpus item by scripts/compare-validate.mjs).
 *
 * Datasource url lines are NOT stripped here: the server format route doesn't
 * strip them either (the formatter passes them through — spike-verified).
 * Throws if the engine rejects the schema; the caller maps failures to
 * { isOk: false } (that wrapping is phase 1b's editorAPI swap).
 */
export const formatSchemaWithWasm = async (sourceText: string): Promise<string> => {
  await initPrismaWasm();
  return prismaWasm.format(JSON.stringify(sourceText), FORMAT_PARAMS);
};

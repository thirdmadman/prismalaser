import stripAnsi from 'strip-ansi';

import type { ISchemaError } from '@/shared/lib/types';

/**
 * Pure (no WASM, no DOM) validation-channel helpers, extracted from
 * validate.ts so they can be unit-tested (validate.test.ts). The wasm engine
 * round-trip itself stays covered by scripts/compare-validate.mjs (the
 * server-vs-client parity gate).
 */

/**
 * Ported VERBATIM from src/shared/lib/validateSchema.ts:6-15 (the server-side
 * validate path this client wrapper mirrors).
 *
 * Prisma 7 removed the datasource connection properties (`url`, `directUrl`,
 * `shadowDatabaseUrl`) from schema files — they moved to `prisma.config.ts`.
 * Users still paste Prisma <= 6 schemas containing these lines, and the
 * connection properties are irrelevant for visualization, so blank them out
 * before validation. Each matched line is replaced with an empty string
 * (the newline is kept) so error row numbers still match the editor.
 */
export const stripDatasourceConnectionProps = (schemaString: string) =>
  schemaString.replace(/^(\s*)(url|directUrl|shadowDatabaseUrl)\s*=.*$/gm, '');

// Ported from src/shared/lib/index.ts:3-12 — same regex, same 'error: ' split,
// same { reason, row } output. Parity of the parsed errors between the server
// engine and the WASM engine is proven per corpus item by
// scripts/compare-validate.mjs (the gate for the phase 1b editorAPI swap).
// eslint-disable-next-line no-regex-spaces
const errRegex = /^(?:Error validating.*?:)?(.+?)\n  -->  schema\.prisma:(\d+)\n/;

const parseDMMFError = (error: string): Array<ISchemaError> =>
  error
    .split('error: ')
    .slice(1)
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion, @typescript-eslint/prefer-regexp-exec
    .map((msg) => msg.match(errRegex)!.slice(1))
    .map(([reason, row]) => ({ reason: reason, row: row }));

/**
 * Client-side error-channel adaptation. The vendored glue's get_dmmf THROWS on
 * validation errors (prisma-schema-wasm.js:152-155) and the thrown Error's
 * message is the JSON-serialized error response
 * `{"error_code": "...", "message": "<diagnostic>"}` — where the diagnostic
 * itself carries ANSI color codes. The server's @prisma/internals getDMMF
 * instead rejects with the (already plain-text) diagnostic as err.message
 * directly. This unwraps the glue's JSON envelope and strips ANSI so the SAME
 * logic as src/shared/lib/validateSchema.ts:26-34 applies to both channels:
 * split on 'error: ' → parseDMMFError, else the raw message string.
 */
export const parseEngineError = (error: unknown): Array<ISchemaError> | string => {
  const rawMessage = error instanceof Error ? error.message : String(error);

  let message: string;
  try {
    const parsed = JSON.parse(rawMessage) as { message?: unknown };
    message = stripAnsi(typeof parsed.message === 'string' ? parsed.message : rawMessage);
  } catch {
    message = stripAnsi(rawMessage);
  }

  if (message.includes('error: ')) {
    return parseDMMFError(message);
  }

  return message;
};

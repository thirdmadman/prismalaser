import stripAnsi from 'strip-ansi';

import { initPrismaWasm } from './client';
import prismaWasm from './prisma-schema-wasm.js';
import type { ISchemaError } from '@/shared/lib/types';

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
const stripDatasourceConnectionProps = (schemaString: string) =>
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

interface IGetDmmfResult {
  datamodel: unknown;
}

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
const parseEngineError = (error: unknown): Array<ISchemaError> | string => {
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

export interface IValidateSchemaResult {
  isOk: boolean;
  /** JSON.stringify'd DMMF.Datamodel on success (matches the server route's `data`). */
  data?: string;
  /**
   * Parsed marker errors ({ reason, row }[]) — or the raw message string when
   * the engine error carries no 'error: ' markers (mirrors
   * validateSchema.ts:30-34, including that string fallback edge).
   */
  errors?: Array<ISchemaError> | string;
}

/**
 * Client-side schema validation with the vendored WASM engine — the client
 * mirror of the server /api/validate path (src/shared/lib/validateSchema.ts +
 * src/app/api/validate/route.ts): strip datasource connection props → get_dmmf
 * → { isOk, data | errors }, matching the { isOk, data?, errors? } contract
 * editorAPI.ts serves today. NOT imported by anything yet — the phase 1b swap
 * rewires editorAPI.ts to this module, gated on scripts/compare-validate.mjs.
 */
export const validateSchemaWithWasm = async (sourceText: string): Promise<IValidateSchemaResult> => {
  await initPrismaWasm();

  try {
    const rawDmmf = prismaWasm.get_dmmf(JSON.stringify({ prismaSchema: stripDatasourceConnectionProps(sourceText) }));
    const { datamodel } = JSON.parse(rawDmmf) as IGetDmmfResult;
    // The glue returns the full DMMF ({ datamodel, schema, mappings }); the app
    // stores .datamodel (server route: resultString = JSON.stringify(dmmf.datamodel)).
    return { isOk: true, data: JSON.stringify(datamodel) };
  } catch (error) {
    return { isOk: false, errors: parseEngineError(error) };
  }
};

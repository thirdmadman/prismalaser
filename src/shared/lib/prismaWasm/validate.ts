import { initPrismaWasm } from './client';
import prismaWasm from './prisma-schema-wasm.js';
import { parseEngineError, stripDatasourceConnectionProps } from './validatePure';
import type { ISchemaError } from '@/shared/lib/types';

interface IGetDmmfResult {
  datamodel: unknown;
}

/**
 * Client-side schema validation with the vendored WASM engine — the client
 * mirror of the server /api/validate path (src/shared/lib/validateSchema.ts +
 * src/app/api/validate/route.ts): strip datasource connection props → get_dmmf
 * → { isOk, data | errors }, matching the { isOk, data?, errors? } contract
 * editorAPI.ts serves today. The pure (wasm-free) helpers live in
 * ./validatePure.ts and are unit-tested there.
 */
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

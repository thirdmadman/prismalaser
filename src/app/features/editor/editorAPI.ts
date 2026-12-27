import { formatSchemaWithWasm } from '@/shared/lib/prismaWasm/format';
import { validateSchemaWithWasm } from '@/shared/lib/prismaWasm/validate';
import type { ISchemaError } from '@/shared/lib/types';

// The seam between the editor's Redux thunks and the schema engine. Phase 1b rewired this
// from fetch('api/validate' | 'api/format') to the client-side WASM wrappers
// (src/shared/lib/prismaWasm/*); the { isOk, data?, errors? } contract that editorSlice.ts
// (validateSchemaAsync / formatSchemaAsync) and store.ts consume is unchanged.

interface IValidateResult {
  isOk: boolean;
  /** JSON.stringify'd DMMF.Datamodel on success — what editorSlice JSON.parses into state.dmmf. */
  data?: string;
  errors?: Array<ISchemaError>;
}

interface IFormatResult {
  isOk: boolean;
  data?: string;
  errors?: string;
}

export const validateSchema = async (sourceText: string): Promise<IValidateResult> => {
  const result = await validateSchemaWithWasm(sourceText);

  if (result.isOk) {
    return { isOk: true, data: result.data };
  }

  const { errors } = result;

  if (typeof errors === 'string') {
    // The wrapper's raw-message fallback (engine diagnostics without 'error: ... -->
    // schema.prisma:LINE' markers) mirrors the deleted server validate path, but
    // editorSlice stores schemaErrors as Array<ISchemaError> and EditorView maps them to
    // Monaco markers — a bare string would crash the marker map at runtime (MIGRATION-PLAN
    // §3 Phase 1 risk (c)). Harden at the seam: normalize the raw message to a single
    // line-1 marker. The parity-proven wrapper itself is untouched.
    return { isOk: false, errors: [{ reason: errors, row: '1' }] };
  }

  return { isOk: false, errors: errors ?? [] };
};

export const formatSchema = async (sourceText: string): Promise<IFormatResult> => {
  try {
    const data = await formatSchemaWithWasm(sourceText);

    // Mirror the deleted /api/format route: an empty format result is a failure.
    if (!data) {
      return { isOk: false, errors: 'Unable to format schema' };
    }

    return { isOk: true, data };
  } catch (error) {
    return { isOk: false, errors: error instanceof Error ? error.message : String(error) };
  }
};

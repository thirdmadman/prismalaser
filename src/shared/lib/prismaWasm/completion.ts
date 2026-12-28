import { initPrismaWasm } from './client';
import prismaWasm from './prisma-schema-wasm.js';
import { stripDatasourceConnectionProps } from './validatePure';

export interface IEngineCompletionItem {
  label: string;
  /** LSP CompletionItemKind number (1 = Text, 2 = Method, …). */
  kind?: number;
  detail?: string;
  documentation?: { value: string } | string;
}

export interface IEngineCompletionList {
  isIncomplete: boolean;
  items: Array<IEngineCompletionItem>;
}

/**
 * The schema uri convention (prisma-wasm-test/HANDOFF.md §4.2): `schema_files`
 * must be the Multiple shape `[[uri, content]]` and `params.textDocument.uri`
 * must be the SAME full `file://` URI, or the engine silently returns an empty
 * CompletionList. One constant for both sides keeps them in sync by
 * construction; it also matches the editor model path (`path="schema.prisma"`).
 */
export const PRISMA_SCHEMA_URI = 'file:///schema.prisma';

/**
 * Client-side completion via the vendored WASM engine — the narrow surface the
 * spike proved (referential actions in @relation(onDelete:/onUpdate:), datasource
 * property names; HANDOFF §4.4). `lineNumber`/`column` are 1-based Monaco
 * coordinates; the engine wants 0-based LSP positions. Connection props are
 * stripped line-preservingly first (Prisma 7 rejects `url` in schema files —
 * HANDOFF §4.3), so positions stay valid.
 */
export const getCompletions = async (
  sourceText: string,
  lineNumber: number,
  column: number
): Promise<IEngineCompletionList> => {
  await initPrismaWasm();

  const schemaFiles = JSON.stringify([[PRISMA_SCHEMA_URI, stripDatasourceConnectionProps(sourceText)]]);
  const params = JSON.stringify({
    textDocument: { uri: PRISMA_SCHEMA_URI },
    position: { line: lineNumber - 1, character: column - 1 },
  });

  return JSON.parse(prismaWasm.text_document_completion(schemaFiles, params)) as IEngineCompletionList;
};

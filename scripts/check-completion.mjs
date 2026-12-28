// Phase 4 guard for client-side completion (the "silent-empty trap",
// prisma-wasm-test/HANDOFF.md §4.2): proves the vendored engine returns real
// items at known triggers AND that a uri mismatch yields the documented
// empty list. Run via `npm run check:completion`.
//
// Loads the generated glue + wasm bytes the same way compare-validate.mjs does
// (the glue is environment-agnostic apart from init(), so Node == browser).
import { readFileSync } from 'node:fs';

import prismaWasm from '../src/shared/lib/prismaWasm/prisma-schema-wasm.js';

prismaWasm.init(new Uint8Array(readFileSync(new URL('../public/prisma_schema_build_bg.wasm', import.meta.url))));

const URI = 'file:///schema.prisma';

const SCHEMA = [
  'datasource db {',
  '  provider = "postgresql"',
  '}',
  '',
  'model User {',
  '  id    Int    @id',
  '  posts Post[]',
  '}',
  '',
  'model Post {',
  '  id       Int     @id',
  '  author   User?   @relation(fields: [authorId], references: [id], onDelete: )',
  '  authorId Int?',
  '}',
].join('\n');

const positionAfter = (text, needle) => {
  const offset = text.indexOf(needle) + needle.length;
  return {
    line: text.slice(0, offset).split('\n').length - 1,
    character: offset - (text.lastIndexOf('\n', offset - 1) + 1),
  };
};

const complete = (text, position, uri = URI) => {
  const schemaFiles = JSON.stringify([[uri, text]]);
  const params = JSON.stringify({ textDocument: { uri }, position });
  return JSON.parse(prismaWasm.text_document_completion(schemaFiles, params));
};

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) failures += 1;
};

// 1. Referential actions at an `onDelete: ` cursor (HANDOFF §4.4 trigger).
const list = complete(SCHEMA, positionAfter(SCHEMA, 'onDelete: '));
const labels = (list.items ?? []).map((item) => item.label);
check(
  'referential actions at onDelete: trigger',
  labels.includes('Cascade') && labels.includes('Restrict'),
  `labels: ${labels.join(', ')}`,
);

// 2. The documented failure mode: schema_files keyed under a DIFFERENT uri than
// params.textDocument.uri -> db.file_id(params.uri) does not resolve -> empty.
const mismatchFiles = JSON.stringify([['file:///other.prisma', SCHEMA]]);
const mismatchParams = JSON.stringify({ textDocument: { uri: URI }, position: positionAfter(SCHEMA, 'onDelete: ') });
const mismatch = JSON.parse(prismaWasm.text_document_completion(mismatchFiles, mismatchParams));
check(
  'uri mismatch yields an empty list (silent-empty trap)',
  (mismatch.items ?? []).length === 0,
  `items: ${(mismatch.items ?? []).length}`,
);

// 3. Datasource property names while `provider` is not yet defined.
const NO_PROVIDER = ['datasource db {', '  ', '}'].join('\n');
const list2 = complete(NO_PROVIDER, { line: 1, character: 2 });
const labels2 = (list2.items ?? []).map((item) => item.label);
check('datasource property names without provider', labels2.includes('provider'), `labels: ${labels2.join(', ')}`);

console.log(failures === 0 ? 'GATE: ALL PASS' : `GATE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
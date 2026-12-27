// Compares the vendored (browser-patched) WASM glue's format() against the
// server-side @prisma/internals.formatSchema — the exact call the main app's
// /api/format route makes. Both run here in Node; the glue is environment-
// agnostic apart from init(), so Node output == browser output.
//
// Run: `npm run compare:format` (after `npm install` and `npm run vendor`).
import { readFileSync } from 'node:fs';

import internals from '@prisma/internals';

import prismaWasm from '../src/shared/lib/prismaWasm/prisma-schema-wasm.js';

// @prisma/internals is CommonJS; destructure off the default import.
const { formatSchema } = internals;

// Init the vendored (browser-patched) glue in Node.
const wasmBytes = readFileSync(new URL('../public/prisma_schema_build_bg.wasm', import.meta.url));
prismaWasm.init(new Uint8Array(wasmBytes));

const text = `model    User{
id  Int @id
email String?  @unique
posts Post[]
}

model Post{
id Int @id
authorId Int
author User @relation(fields: [authorId], references: [id])
}

datasource db{
provider = "postgresql"
}
`;

// Server-side: the main app's exact call (Multiple shape, reads result[0][1]).
const serverResult = await formatSchema({ schemas: [['schema.prisma', text]] });
const serverFormatted = serverResult[0][1];

const fmtParams = { textDocument: { uri: 'file:/dev/null' }, options: { tabSize: 2, insertSpaces: true } };

// Client-side vendored wasm, Single shape (what the browser will use) -> plain text.
const clientSingle = prismaWasm.format(JSON.stringify(text), JSON.stringify(fmtParams));

// Client-side vendored wasm, Multiple shape (what @prisma/internals uses internally) -> JSON.
const clientMultiRaw = prismaWasm.format(JSON.stringify([['schema.prisma', text]]), JSON.stringify(fmtParams));
const clientMulti = JSON.parse(clientMultiRaw)[0][1];

console.log('=== format comparison: vendored browser glue vs server-side formatSchema ===');
console.log('server === client(Single):', serverFormatted === clientSingle);
console.log('server === client(Multiple):', serverFormatted === clientMulti);
console.log('\n--- input (unformatted) ---');
process.stdout.write(text);
console.log('\n--- server-side formatSchema output ---');
process.stdout.write(serverFormatted);
if (serverFormatted !== clientSingle) {
  console.log('\n--- client(Single) output (DIFFERS) ---');
  process.stdout.write(clientSingle);
}

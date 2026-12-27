// Parity harness: server-side @prisma/internals (getDMMF + formatSchema — the exact calls the
// app's /api/validate and /api/format routes make today) vs the vendored client-side WASM glue
// (get_dmmf + format — what the phase 1b wrappers in src/shared/lib/prismaWasm/ will call).
//
// THIS IS THE GATE for phase 1b (the editorAPI swap). For every corpus item:
//   - validate: DMMF .datamodel JSON (success) and parsed Monaco-marker errors { reason, row }
//     (failure) must be identical between the two engines after each side's error-channel
//     handling (server: stripAnsi(err.message); client: unwrap the glue's JSON error envelope
//     + stripAnsi — empirically confirmed shapes, see the probe notes in validate.ts);
//   - format: output must be byte-identical (or both sides fail — the routes/wrappers only
//     surface isOk, never the format error text);
//   - corpus integrity: a schema expected valid must succeed on the SERVER (a vacuous
//     both-sides-fail "parity" pass would prove nothing).
// Exit code is 1 on any mismatch.
//
// The production wrappers are TypeScript and cannot be imported from this .mjs, so the small
// strip + parseDMMFError + error-unwrap logic is INLINED here — it mirrors
// src/shared/lib/validateSchema.ts, src/shared/lib/index.ts, and
// src/shared/lib/prismaWasm/validate.ts respectively (keep all in sync if any changes).
//
// Run: `node scripts/compare-validate.mjs` (after `npm install` + `npm run vendor`).
import { readFileSync } from 'node:fs';

import internals from '@prisma/internals';
import stripAnsi from 'strip-ansi';

import prismaWasm from '../src/shared/lib/prismaWasm/prisma-schema-wasm.js';

// @prisma/internals is CommonJS; destructure off the default import.
const { getDMMF, formatSchema } = internals;

// Init the vendored (browser-patched) glue in Node — same as compare-format.mjs. The glue is
// environment-agnostic apart from init(), so Node output == browser output.
prismaWasm.init(new Uint8Array(readFileSync(new URL('../public/prisma_schema_build_bg.wasm', import.meta.url))));

// ---------------------------------------------------------------------------
// Mirrors of the production logic (see header)
// ---------------------------------------------------------------------------

// src/shared/lib/validateSchema.ts:14-15 (verbatim — line-preserving so marker rows stay aligned).
const stripDatasourceConnectionProps = (schemaString) =>
  schemaString.replace(/^(\s*)(url|directUrl|shadowDatabaseUrl)\s*=.*$/gm, '');

// src/shared/lib/index.ts:4-12 (verbatim).
const errRegex = /^(?:Error validating.*?:)?(.+?)\n  -->  schema\.prisma:(\d+)\n/;
const parseDMMFError = (error) =>
  error
    .split('error: ')
    .slice(1)
    .map((msg) => msg.match(errRegex).slice(1))
    .map(([reason, row]) => ({ reason, row }));

const hasAnsi = (text) => /\u001B\[/u.test(text);

// Server-side validate — mirrors src/shared/lib/validateSchema.ts:17-44 + the /api/validate route.
const serverValidate = async (strippedText) => {
  try {
    const dmmf = await getDMMF({ datamodel: strippedText });
    return { ok: true, data: JSON.stringify(dmmf.datamodel), ansi: false };
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    const message = stripAnsi(rawMessage);
    return {
      ok: false,
      errors: message.includes('error: ') ? parseDMMFError(message) : message,
      ansi: hasAnsi(rawMessage),
    };
  }
};

// Client-side validate — mirrors src/shared/lib/prismaWasm/validate.ts. The get_dmmf input
// shape { prismaSchema } was empirically confirmed against the pinned glue (probe 2026-12-27);
// a wrong shape would throw "unreachable" and fail parity here.
const clientValidate = (strippedText) => {
  try {
    const rawDmmf = prismaWasm.get_dmmf(JSON.stringify({ prismaSchema: strippedText }));
    return { ok: true, data: JSON.stringify(JSON.parse(rawDmmf).datamodel), ansi: false };
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    // The glue throws an Error whose message is the JSON-serialized { error_code, message };
    // the diagnostic inside carries ANSI codes. Unwrap, then apply the server's logic.
    let inner = rawMessage;
    let envelope = 'raw';
    try {
      const parsed = JSON.parse(rawMessage);
      if (typeof parsed?.message === 'string') {
        inner = parsed.message;
        envelope = 'json';
      }
    } catch {
      // not JSON — treat the raw message as the diagnostic
    }
    const message = stripAnsi(inner);
    return {
      ok: false,
      errors: message.includes('error: ') ? parseDMMFError(message) : message,
      ansi: hasAnsi(inner),
      envelope,
    };
  }
};

// Client-side format params — exactly what src/shared/lib/prismaWasm/format.ts sends
// (Single shape + DocumentFormattingParams, tabSize 2 / insertSpaces true).
const FORMAT_PARAMS = JSON.stringify({
  textDocument: { uri: 'file:///schema.prisma' },
  options: { tabSize: 2, insertSpaces: true },
});

// Server-side format — mirrors the /api/format route (Multiple shape, reads [0][1]).
const serverFormat = async (rawText) => {
  try {
    const result = await formatSchema({ schemas: [['schema.prisma', rawText]] });
    return { ok: true, data: result[0][1] };
  } catch (err) {
    return { ok: false, message: String(err?.message ?? err) };
  }
};

// Client-side format — mirrors src/shared/lib/prismaWasm/format.ts (Single shape -> plain text).
const clientFormat = (rawText) => {
  try {
    return { ok: true, data: prismaWasm.format(JSON.stringify(rawText), FORMAT_PARAMS) };
  } catch (err) {
    return { ok: false, message: String(err?.message ?? err) };
  }
};

// ---------------------------------------------------------------------------
// Corpus
// ---------------------------------------------------------------------------

// (a) The Prismalaser demo schema (src/shared/config/index.ts INITIAL_PLACEHOLDER_SCHEMA)
// WITH the url line and /// @Prismalaser.position comments — the real-world shape the app
// validates on every debounced keystroke and formats on demand.
const demoSchema = `
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

/// @Prismalaser.position(x: 100, y: -100)
model User {
  id Int @id @default(autoincrement())
  createdAt DateTime @default(now())
  email String @unique
  name String?
  role Role @default(USER)
  posts Post[]
}

/// @Prismalaser.position(x: -900, y: -10)
model Post {
  id Int @id @default(autoincrement())
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  published Boolean @default(false)
  title String @db.VarChar(255)
  author User? @relation(fields: [authorId], references: [id])
  authorId Int?
}

/// @Prismalaser.position(x: -480, y: -40)
enum Role {
  USER
  ADMIN
}
`.trim();

// (c) A schema with @relation(onDelete:/onUpdate:) triggers (valid).
const onDeleteSchema = `
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

/// @Prismalaser.position(x: 0, y: 0)
model User {
  id    Int    @id
  email String @unique
  posts Post[]
}

/// @Prismalaser.position(x: -400, y: 0)
model Post {
  id       Int    @id
  authorId Int
  author   User   @relation(fields: [authorId], references: [id], onDelete: Cascade, onUpdate: Restrict)
  tagged   Tag[]
}

model Tag {
  id    Int    @id
  name  String
  posts Post[]
}
`.trim();

// (b) Invalid schemas that produce Monaco marker errors (each verified to yield
// 'error: ...\n  -->  schema.prisma:LINE' diagnostics from the engine).
const invalidSchemas = {
  // Bad field type — also carries a url line, so strip + marker-row alignment is exercised
  // on an invalid schema (the blanked url line must not shift reported rows).
  'invalid-field-type': `
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id    Int @id
  email EmailType
}
`.trim(),
  // Unknown model reference in a relation.
  'invalid-model-ref': `
datasource db {
  provider = "postgresql"
}

model Post {
  id       Int     @id
  authorId Int
  author   Unknown @relation(fields: [authorId], references: [id])
}
`.trim(),
  // Malformed attribute (unclosed parenthesis).
  'invalid-malformed-attribute': `
datasource db {
  provider = "postgresql"
}

model User {
  id Int @id @default(autoincrement()
}
`.trim(),
  // Several errors at once (multi-error output parity).
  'invalid-multi-error': `
datasource db {
  provider = "postgresql"
}

model User {
  id    Int @id
  email EmailType
  age   Person
  name  String @id @id
}
`.trim(),
};

const corpus = [
  { name: 'demo-schema (url + position comments)', schema: demoSchema, expectValid: true },
  { name: 'on-relation-cascade (valid)', schema: onDeleteSchema, expectValid: true },
  ...Object.entries(invalidSchemas).map(([name, schema]) => ({ name, schema, expectValid: false })),
];

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

let failures = 0;
let validateParityCount = 0;
let datamodelCount = 0;
let errorsParityCount = 0;
let formatParityCount = 0;
let serverAnsiSeen = false;
let clientAnsiSeen = false;
let clientEnvelopeSeen = false;

console.log('=== validate/format parity: server @prisma/internals vs vendored client WASM glue ===');
console.log(
  `engine: @prisma/internals (server routes today) vs @prisma/prisma-schema-wasm vendored glue (phase 1b wrappers)\n`
);

for (const [index, item] of corpus.entries()) {
  const stripped = stripDatasourceConnectionProps(item.schema);
  const linesBefore = item.schema.split('\n').length;
  const linesAfter = stripped.split('\n').length;
  const stripPreservesLines = linesBefore === linesAfter;

  const server = await serverValidate(stripped);
  const client = clientValidate(stripped);

  let validateParity;
  if (server.ok !== client.ok) {
    validateParity = false;
  } else if (server.ok) {
    validateParity = server.data === client.data;
    datamodelCount += 1;
  } else {
    validateParity = JSON.stringify(server.errors) === JSON.stringify(client.errors);
    errorsParityCount += 1;
  }
  if (validateParity) validateParityCount += 1;
  else failures += 1;

  const expectationMet = server.ok === item.expectValid;
  if (!expectationMet) failures += 1;

  const serverFmt = await serverFormat(item.schema);
  const clientFmt = clientFormat(item.schema);
  const formatParity = serverFmt.ok === clientFmt.ok && (serverFmt.ok ? serverFmt.data === clientFmt.data : true);
  if (formatParity) formatParityCount += 1;
  else failures += 1;

  if (!server.ok && server.ansi) serverAnsiSeen = true;
  if (!client.ok && client.ansi) clientAnsiSeen = true;
  if (!client.ok && client.envelope === 'json') clientEnvelopeSeen = true;

  const status = (pass) => (pass ? 'PASS' : 'FAIL');
  console.log(`[${index + 1}/${corpus.length}] ${item.name} — expect: ${item.expectValid ? 'VALID' : 'INVALID'}`);
  console.log(`  strip:    ${linesBefore} -> ${linesAfter} lines (line-preserving: ${status(stripPreservesLines)})`);
  console.log(
    `  validate: server=${server.ok ? 'OK' : 'ERR'} client=${client.ok ? 'OK' : 'ERR'} -> ` +
      `${server.ok ? '.datamodel JSON identical' : 'parsed errors identical'}: ${status(validateParity)}`
  );
  if (!server.ok) {
    console.log(`    errors (both sides): ${JSON.stringify(server.errors)}`);
    if (JSON.stringify(server.errors) !== JSON.stringify(client.errors)) {
      console.log(`    CLIENT DIFFERS:    ${JSON.stringify(client.errors)}`);
    }
    console.log(`    client error envelope: ${client.envelope}`);
  }
  console.log(
    `  format:   server=${serverFmt.ok ? 'OK' : 'ERR'} client=${clientFmt.ok ? 'OK' : 'ERR'} -> ` +
      `${serverFmt.ok ? 'output identical' : 'both-fail parity (error text not user-visible)'}: ${status(formatParity)}`
  );
  if (!serverFmt.ok || !clientFmt.ok) {
    console.log(`    format failure messages (informational, NOT compared):`);
    console.log(`      server: ${JSON.stringify(serverFmt.ok ? null : serverFmt.message.slice(0, 160))}`);
    console.log(`      client: ${JSON.stringify(clientFmt.ok ? null : clientFmt.message.slice(0, 160))}`);
  }
  console.log(
    `  ANSI:     server raw msg: ${server.ok ? 'n/a' : server.ansi} | client inner msg: ${client.ok ? 'n/a' : client.ansi}`
  );
  console.log('');
}

// Informational: prove the url-stripping is load-bearing — the demo schema WITHOUT stripping
// must be rejected by both engines (Prisma 7 removed datasource url from schema files).
console.log('--- informational: url-stripping necessity (demo schema, NOT stripped) ---');
const unstrippedServer = await serverValidate(demoSchema);
const unstrippedClient = clientValidate(demoSchema);
console.log(
  `  server rejects unstripped: ${!unstrippedServer.ok} | client rejects unstripped: ${!unstrippedClient.ok}`
);
if (!unstrippedServer.ok || !unstrippedClient.ok) {
  const sample = !unstrippedClient.ok ? unstrippedClient.errors : unstrippedServer.errors;
  console.log(`  sample (client side): ${JSON.stringify(sample).slice(0, 220)}`);
}
console.log('');

const validCount = corpus.filter((item) => item.expectValid).length;
console.log('=== SUMMARY ===');
console.log(
  `  corpus: ${corpus.length} items (${validCount} expected valid, ${corpus.length - validCount} expected invalid)`
);
console.log(
  `  validate parity: ${validateParityCount}/${corpus.length} (datamodel JSON: ${datamodelCount}, parsed errors: ${errorsParityCount})`
);
console.log(`  format parity:   ${formatParityCount}/${corpus.length}`);
console.log(
  `  strip-ansi:      server error messages ANSI: ${serverAnsiSeen ? 'YES' : 'no'} | client (glue) error messages ANSI: ${clientAnsiSeen ? 'YES' : 'no'}`
);
console.log(
  `  client error envelope: ${clientEnvelopeSeen ? 'JSON {error_code, message} observed' : 'no JSON envelope observed'}`
);
console.log(
  `  GATE: ${failures === 0 ? 'ALL PASS — phase 1b (editorAPI swap) may proceed' : `${failures} MISMATCH(ES) — do NOT proceed to 1b`}`
);

process.exitCode = failures === 0 ? 0 : 1;

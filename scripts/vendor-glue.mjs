// Vendors @prisma/prisma-schema-wasm's Node-only CommonJS glue into a browser
// ESM module, and copies the wasm binary into public/ for runtime fetch.
//
// WHY: the published package's glue ends with a Node-only init block that does
//   const wasmBytes = require('fs').readFileSync(`${__dirname}/..._bg.wasm`);
//   const wasm = new WebAssembly.Instance(new WebAssembly.Module(wasmBytes), imports).exports;
// and self-instantiates at import time. That crashes in a browser (no `fs`, no
// `__dirname`). We replace it with an exported `init(wasmBytes)` that
// instantiates from bytes the host fetches — the same workaround upstream
// Prismaliser applies via a yarn patch (their `__init(wasmBytes)`).
//
// Everything else (the ~530 lines of wasm-bindgen marshalling) is portable and
// kept verbatim. Run: `npm run vendor` (also wired as `postinstall`).
//
// Outputs (both gitignored — regenerated from node_modules on every install):
//   src/shared/lib/prismaWasm/prisma-schema-wasm.js
//   public/prisma_schema_build_bg.wasm
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const pkgSrc = resolve(root, 'node_modules/@prisma/prisma-schema-wasm/src');

const gluePath = resolve(pkgSrc, 'prisma_schema_build.js');
const wasmPath = resolve(pkgSrc, 'prisma_schema_build_bg.wasm');

let out = readFileSync(gluePath, 'utf8');

// 1) Top: add a local `exports` object + mutable `wasm` + a panic-registry shim,
//    and point the wasm import namespace at the local object (not module.exports).
const topOld = `let imports = {};
imports['__wbindgen_placeholder__'] = module.exports;`;
const topNew = `// Vendored + patched for browser ESM use. Do not edit by hand — see scripts/vendor-glue.mjs.
// @ts-nocheck
/* eslint-disable */
const exports = {};
let wasm;
// The wasm calls global.PRISMA_WASM_PANIC_REGISTRY.set_message() on a Rust panic.
// In Node that global is provided by @prisma/internals; here we shim it so a panic
// is logged instead of throwing a confusing ReferenceError.
globalThis.PRISMA_WASM_PANIC_REGISTRY ??= {
  set_message: (message) => console.error('[prisma-schema-wasm panic]', message),
};
let imports = {};
imports['__wbindgen_placeholder__'] = exports;`;
if (!out.includes(topOld)) throw new Error('vendor: top anchor not found — package layout changed?');
out = out.replace(topOld, topNew);

// 2) `global` is Node-only; the panic shim must use globalThis in the browser.
out = out.split('global.PRISMA_WASM_PANIC_REGISTRY').join('globalThis.PRISMA_WASM_PANIC_REGISTRY');

// 3) Bottom: replace the Node-only auto-init with an exported init(wasmBytes).
const bottomRe = /const wasmPath = [\s\S]*?wasm\.__wbindgen_start\(\);/;
if (!bottomRe.test(out)) throw new Error('vendor: bottom init anchor not found — package layout changed?');
out = out.replace(
  bottomRe,
  `exports.init = function (wasmBytes) {
  const wasmModule = new WebAssembly.Module(wasmBytes);
  wasm = new WebAssembly.Instance(wasmModule, imports).exports;
  wasm.__wbindgen_start();
};

export default exports;`
);

// Guard: no Node-only constructs may survive the patch.
for (const bad of ["require('fs')", '__dirname', 'module.exports']) {
  if (out.includes(bad)) throw new Error(`vendor: Node-only construct survived patch: ${bad}`);
}
if (!out.includes('export default exports')) throw new Error('vendor: export default missing');

const outDir = resolve(root, 'src/shared/lib/prismaWasm');
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'prisma-schema-wasm.js'), out, 'utf8');

// Copy the wasm binary into public/ so the page can fetch it at runtime.
mkdirSync(resolve(root, 'public'), { recursive: true });
copyFileSync(wasmPath, resolve(root, 'public/prisma_schema_build_bg.wasm'));

const pkgJson = JSON.parse(readFileSync(resolve(root, 'node_modules/@prisma/prisma-schema-wasm/package.json'), 'utf8'));
console.log('vendor: wrote src/shared/lib/prismaWasm/prisma-schema-wasm.js + public/prisma_schema_build_bg.wasm');
console.log(`vendor: source @prisma/prisma-schema-wasm@${pkgJson.version}`);

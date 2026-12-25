# AGENTS.md

Guidance for AI agents working in this repository.

## Project

Prismalaser — a web app for visualizing and editing Prisma ORM schemas. The user edits
`schema.prisma` in a Monaco editor (left pane) and sees a live React Flow diagram of
models, enums, and relations (right pane). It is a self-hostable, client-first tool:
no database, no server-side schema storage. A deep fork/rework of
[Prismaliser](https://github.com/Ovyerus/prismaliser). Licensed GPL-3.0.

## Stack

- Next.js 16 (App Router; Turbopack is the default bundler for dev and build) + React 19
  + TypeScript 5.9 (strict mode)
- Redux Toolkit (slices + listener middleware) via react-redux
- `@xyflow/react` (React Flow) for the graph; `elkjs` for auto-layout
- `@monaco-editor/react` with a custom Prisma grammar (`src/shared/lib/monacoPrismaLanguage.ts`)
- `@prisma/internals` / `@prisma/generator-helper` 7.x (`getDMMF`, `formatSchema`, DMMF
  types) — server-side only; externalized via `serverExternalPackages` in `next.config.ts`
  (Next 16 builds with Turbopack and a custom `webpack` key in next.config fails the build)
- Tailwind CSS 4, SCSS modules, `lz-string` (compression), `html-to-image` (PNG export),
  `ramda`, `react-use`, `@iconify/react`
- **No test framework is configured. There are no tests.** Verify with lint + build + manual browser checks.

## Commands

```sh
npm i            # install deps
npm run dev      # dev server (NODE_OPTIONS=--inspect)
npm run build    # production build (standalone output)
npm run lint     # eslint . — ESLint 9 flat config, very strict (`next lint` was removed in Next 16)
npm run docker:build / docker:start / docker:up / start:prod   # Docker lifecycle (3333:3000)
```

Agent dev container: `docker compose -f docker-compose-opencode.yaml up -d --build`
(profile `tools` services `seed`/`compare`/`copyback` sync files between host and container).

## Architecture — Feature-Sliced Design

Layers import downward only: `app → pages → widgets → features → shared`.

- **Root `app/`** — thin re-export shims ONLY (`app/page.tsx` → `@/pages/main`,
  `app/api/*` → `src/app/api/*`). Real code lives in `src/`. Never put logic here.
- **Root `pages/`** — exists solely to stop Next.js from treating `src/pages` as the
  Pages Router (see `pages/README.md`). Do not add files to it.
- **`src/app`** — store, providers, Redux slices (`editor`, `flowView`, `configs`), `tailwind.css`
- **`src/pages`** — route compositions (`main` = editor + viewer, `about`)
- **`src/widgets`** — `schema-editor`, `schema-viewer`, `editor-top-menu`, `web-pages-header`
- **`src/shared`** — config, libs, small UI atoms
- Path alias: `@/*` → `./src/*`

### Core data flow

1. Typing in Monaco dispatches `setText` (editorSlice).
2. `listenerMiddleware` (`src/app/store.ts`) on text change: 1s debounce → LZ-compress to
   localStorage → `POST api/validate`.
3. `api/validate` runs `getDMMF` from `@prisma/internals`; returns DMMF JSON or parsed
   errors (`parseDMMFError` extracts line numbers for Monaco markers).
4. On success `editor.dmmf` is set → second listener dispatches `rearrangeNodes` →
   `generateFlowFromDMMF` builds React Flow nodes/edges.
5. Node position precedence: ELK layout result → `/// @Prismalaser.position(...)` comment →
   previous position → 0.
6. Dragging a node rewrites the position comment **inside the schema text itself**
   (`updateSchemaStringByChanges`).

### Key formats & keys

- Position comment (persisted in `schema.prisma`):
  `/// @Prismalaser.position(x: 100, y: -100)`
- Share links: `?data=<LZ-compressed URI-encoded schema>`
- localStorage keys: `Prismalaser.schemaCompressed`, `Prismalaser.schemaEditorWidth`
- Implicit many-to-many relations render as synthetic "virtual" join nodes
  (`generateImplicitModelNodes`, ids prefixed `_`)

## Code style

- TypeScript strict. Interfaces prefixed `I`, types prefixed `T` (`IModelNodeData`, `TCustomNode`).
- Files/folders kebab-case; components PascalCase; slice exports `set*`/`select*`.
- Prettier: single quotes, semicolons, 120 print width, 2-space indent, LF.
- ESLint enforces: import order (react → external → `@/` internal → styles), sorted exports
  in `index.*` files, `consistent-type-imports`, generic array types (`Array<T>`, not `T[]`),
  jsx-a11y strict, no unsafe `any`. Where `any` is unavoidable, use a targeted
  `eslint-disable-next-line` with the rule named — follow the existing pattern.
- Slices: use `createAppSlice` (supports asyncThunk); export actions and selectors together.
- Client components: `'use client'` at the top.
- Styling: Tailwind utilities first; SCSS modules only for React Flow node internals
  (`Node.module.scss`); CSS modules for viewer chrome.
- Theme: `dark` class toggled on `<html>` by `ThemeProvider`; Tailwind 4 custom variant
  defined in `src/app/tailwind.css`.

## Server code

Only two API routes: `src/app/api/format/route.ts` and `src/app/api/validate/route.ts`
(POST, JSON body `{ sourceText }`, response `{ isOk, data?, errors? }`). Keep
`@prisma/internals` externalized in `next.config.ts`. The validate path blanks datasource
connection properties (`url`, `directUrl`, `shadowDatabaseUrl`) before `getDMMF` — Prisma 7
removed them from schema files; the stripping is line-preserving so error row numbers still
match the editor. The formatter passes those lines through untouched.

## Conventions

- Commits: Conventional Commits (`fix`, `feat`, `refactor`, `ci`, `docs`, `test`, `chore`),
  issue reference as `(#12)`.
- Branches: `<type>/issue-<N>/<description>` (e.g. `feature/issue-12/add-export`);
  use `no-ref` when there is no issue. See `docs/CONTRIBUTING.md`.
- CI publishes Docker images to GHCR on push to `master`.

## Gotchas

- Schema text is the single source of truth; node positions live in it as comments.
  The position parsers (`insertPositionCommentsToSchemaString`,
  `updateSchemaStringByChanges`, `extractNodePositionDataFromCommentString`) are
  index/string-based and brittle — test schema-editing changes manually with real schemas.
- `validateSchemaAsync` is defined inside `editorSlice`'s `reducers` block (unusual but intentional).
- The DMMF stored in state is actually `DMMF.Datamodel` (cast via `any` in `setDmmf`).
- `EditorTopMenu`'s "Settings" menu is a placeholder (renders "Empty").
- `RootLayout.tsx` still has default `create-next-app` metadata alongside the real `<head>` tags.
- Version ceilings (verified Dec 2026): ESLint must stay at 9 (latest `eslint-plugin-import`,
  `eslint-plugin-jsx-a11y`, `eslint-plugin-react` still peer-cap at `^9`); TypeScript must
  stay at 5.9 (`typescript-eslint` peers `typescript <6.1` and TS 7 ships no programmatic
  API); sass must stay at 1.x (`next@16.5.3` declares `peerOptional sass ^1.3.0`).
  These five are **pinned exact** in package.json (`eslint`, `@eslint/js`, `typescript`,
  `sass`, `@types/node` — the last matches the Docker node:22 runtime): do not bump them
  without re-checking the ceiling above; `@types/node` moves only together with the
  Dockerfile runtime.
- React Flow 13: `onNodesChange` receives a `NodeChangeset` (use `toArray()` / `applyTo()`,
  not arrays + `applyNodeChanges`); the `colorMode` prop is gone (dark mode is auto-detected
  from the `.dark` class on `<html>`); library styles live in `@layer xyflow` — the layer
  order is declared at the top of `src/app/tailwind.css`, which must stay the first CSS
  import in `RootLayout.tsx`.
- Docker runs `node:22-alpine` (Node 20 is EOL; Prisma 7 and ESLint 10 both require ≥ 20.19).
- `next build` no longer lints and `next lint` is gone — lint runs only via `npm run lint`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

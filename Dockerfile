###############################################################################
# Stage 1 — builder: install deps, vendor the Prisma WASM engine, build the SPA
###############################################################################
FROM node:22-alpine AS builder

WORKDIR /build

# Install dependencies first for layer caching. DevDependencies are REQUIRED:
# `npm run build` (tsc --noEmit && vite build) needs vite, typescript, sass,
# tailwind and @vitejs/plugin-react; `npm run vendor` (below) needs the
# @prisma/prisma-schema-wasm devDep.
#
# --ignore-scripts: the root postinstall runs `npm run vendor`, which needs
# scripts/vendor-glue.mjs — but only package.json + package-lock.json are on
# disk at this point (for layer caching), so postinstall would die with
# MODULE_NOT_FOUND. Skip lifecycle scripts here and run `npm run vendor`
# explicitly AFTER `COPY . .`, when both the script and node_modules exist.
# (esbuild and friends need no install scripts — their binaries come from
# platform optional-deps.)
# Do NOT set NODE_ENV=production and do NOT pass --omit=dev in this stage.
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# Copy the application source (.dockerignore keeps node_modules, dist, the
# prisma-wasm-test spike and local cruft out of the context). Run vendor
# explicitly here — postinstall was skipped via --ignore-scripts above — so a
# layout drift in @prisma/prisma-schema-wasm fails loudly at this step (the
# vendor script's anchor guards throw) instead of bundling stale artifacts.
COPY . .
RUN npm run vendor

# GTM id is a build-time constant: Vite inlines import.meta.env.VITE_GTM_ID
# (the successor of NEXT_PUBLIC_GTM_ID). Empty by default — the CI-published
# image ships without GTM, same as before the Vite swap.
ARG VITE_GTM_ID=
ENV VITE_GTM_ID=${VITE_GTM_ID}

RUN npm run build

###############################################################################
# Stage 2 — runner: nginx serves the static dist/. No Node runtime in the image.
###############################################################################
FROM nginx:alpine AS runner

# SPA fallback + application/wasm MIME + cache policy + gzip (see file).
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /build/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://127.0.0.1/ || exit 1
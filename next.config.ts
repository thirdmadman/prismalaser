import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  // @prisma/internals is a heavy CommonJS package; keep it out of the bundle
  // and resolve it from node_modules at runtime (works with Turbopack, which
  // replaces the previous webpack externals hack since Next.js 16).
  serverExternalPackages: ['@prisma/internals'],
};

export default nextConfig;

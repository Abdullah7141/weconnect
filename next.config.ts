import type { NextConfig } from 'next'
const config: NextConfig = {
  distDir: process.env.WC_BUILD_DIR || '.next',
  serverExternalPackages: ['@electric-sql/pglite', 'sharp', 'pdf-lib'],
  poweredByHeader: false,
  devIndicators: false,
  experimental: { serverActions: { bodySizeLimit: '12mb' } },
}
export default config

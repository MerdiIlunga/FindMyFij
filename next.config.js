/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ...(process.env.FIJ_PLAYWRIGHT === '1' ? { distDir: process.env.FIJ_PLAYWRIGHT_DIST_DIR || '.next-playwright' } : {}),
  experimental: { serverComponentsExternalPackages: ['sequelize'] },
  sassOptions: {
    includePaths: ['./src/styles'],
  },
};

module.exports = nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: { serverComponentsExternalPackages: ['sequelize'] },
  sassOptions: {
    includePaths: ['./src/styles'],
  },
};

module.exports = nextConfig;

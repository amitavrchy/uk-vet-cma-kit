/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@cma/shared'],
  eslint: { ignoreDuringBuilds: true }, // TODO: add ESLint config
};
export default nextConfig;

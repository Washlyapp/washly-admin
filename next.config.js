/** @type {import('next').NextConfig} */
const nextConfig = {
  // Silence fetch cache warnings in dev when proxying to the Express API
  experimental: {
    serverComponentsExternalPackages: [],
  },
};

module.exports = nextConfig;

/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  serverExternalPackages: ['pg', 'unpdf', 'mammoth'],
  experimental: { serverActions: { bodySizeLimit: '50mb' } },
};

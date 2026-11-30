/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  // Meta etiketleri (title, description, canonical, og) her zaman <head> içinde ilk yanıtla gelsin;
  // Next 15 varsayılanı bunları dinamik sayfalarda sonradan (gövdeye) akıtıyor ve SEO araçları göremiyordu.
  htmlLimitedBots: /.*/,
  outputFileTracingRoot: process.cwd(),
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;

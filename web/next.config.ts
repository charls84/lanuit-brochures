import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [{ source: "/prototipo", destination: "/prototipo/index.html", permanent: false }];
  },
};

export default nextConfig;

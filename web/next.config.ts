import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Los binarios comprimidos de Chromium no los detecta el rastreo de archivos: se incluyen a mano en la ruta del PDF.
  outputFileTracingIncludes: {
    "/api/brochures/**": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  async redirects() {
    return [{ source: "/prototipo", destination: "/prototipo/index.html", permanent: false }];
  },
};

export default nextConfig;

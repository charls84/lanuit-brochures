import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Los binarios comprimidos de Chromium no los detecta el rastreo de archivos: se incluyen a mano en la ruta del PDF.
  outputFileTracingIncludes: {
    "/api/brochures/**": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  // Cabeceras básicas: que nadie incruste la aplicación en otro sitio, que el navegador no adivine tipos de archivo
  // y que al salir a otro sitio no se envíe la dirección completa (los links de clientes llevan el nombre del cliente).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  async redirects() {
    return [{ source: "/prototipo", destination: "/prototipo/index.html", permanent: false }];
  },
};

export default nextConfig;

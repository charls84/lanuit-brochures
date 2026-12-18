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
      // El service worker se revisa en cada visita: así un cambio llega a la aplicación instalada sin esperar.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      // El tipo estándar, que aceptan todos los navegadores (por defecto sale como audio/x-aac).
      // La música no cambia seguido: el navegador la guarda y no la descarga en cada brochure.
      { source: "/musica/:path*", headers: [{ key: "Content-Type", value: "audio/aac" }, { key: "Cache-Control", value: "public, max-age=2592000" }] },
    ];
  },
};

export default nextConfig;

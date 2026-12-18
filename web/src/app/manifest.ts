import type { MetadataRoute } from "next";

/**
 * La plataforma se puede instalar como aplicación (PWA) en el celular o el computador.
 * Solo es instalable: sin internet muestra un aviso (public/sin-conexion.html) y no guarda datos.
 * Los colores son los de colors.css (--n-950 de fondo, --n-900 de barra); aquí van en hex porque el manifiesto no lee CSS.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Brochures La Nuit",
    short_name: "La Nuit",
    description: "Arma, revisa y publica los brochures de La Nuit Iluminación.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#12100e",
    theme_color: "#171717",
    icons: [
      { src: "/app/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

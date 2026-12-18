import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { LeaveDialog } from "@/components/leave-dialog";
import { ServiceWorker } from "@/components/service-worker";
import "./colors.css";
import "./globals.css";

const inter = Inter({
  variable: "--font-ui",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Brochures La Nuit",
  description: "Plataforma para armar los brochures de producto de La Nuit Iluminación.",
  // La aplicación todavía no es pública: que los buscadores no la indexen.
  robots: { index: false, follow: false },
  // Instalada en iPhone o iPad (Compartir > Agregar a inicio): abre sin la barra del navegador.
  appleWebApp: { capable: true, title: "La Nuit", statusBarStyle: "black" },
};

// Color de la barra del sistema en la aplicación instalada: el negro de La Nuit (--n-900).
export const viewport: Viewport = { themeColor: "#171717" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={inter.variable}>
      <body>
        {children}
        <Suspense fallback={null}>
          <LeaveDialog />
        </Suspense>
        <ServiceWorker />
      </body>
    </html>
  );
}

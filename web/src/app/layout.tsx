import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { LeaveDialog } from "@/components/leave-dialog";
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
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={inter.variable}>
      <body>
        {children}
        <Suspense fallback={null}>
          <LeaveDialog />
        </Suspense>
      </body>
    </html>
  );
}

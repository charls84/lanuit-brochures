import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/top-bar";
import { Importer } from "@/features/carga/importer";

export const metadata: Metadata = { title: "Carga inicial · Brochures La Nuit" };
// Cada foto se procesa en el servidor (medidas y versiones): puede tardar unos segundos.
export const maxDuration = 60;

export default function InitialLoadPage() {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <div className="lead">
          <Link href="/fichas" className="back">
            ← Fichas
          </Link>
          <h1>Carga inicial</h1>
          <p className="muted">
            Crea las fichas sacadas de los brochures de Canva, con sus marcas y fotos. Las fotos que vienen del PDF son provisionales: cámbialas por las
            originales en cada ficha cuando las tengas.
          </p>
        </div>
        <Importer />
      </main>
    </>
  );
}

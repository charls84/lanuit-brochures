import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/top-bar";
import { Importer } from "@/features/carga/importer";

export const metadata: Metadata = { title: "Importar fichas · Brochures La Nuit" };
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
          <h1>Importar fichas</h1>
          <p className="muted">
            Crea varias fichas de una vez, con sus marcas y fotos.
          </p>
        </div>
        <Importer />
      </main>
    </>
  );
}

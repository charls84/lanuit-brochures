import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { listBrands, listFichaTexts } from "@/features/fichas/data";
import { FichaEditor } from "@/features/fichas/ficha-editor";

export const metadata: Metadata = { title: "Crear ficha · Brochures La Nuit" };

async function NewFicha() {
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Las fichas se crean en staging.</p>;
  }
  const [brands, others] = await Promise.all([listBrands(), listFichaTexts()]);
  return <FichaEditor ficha={null} brands={brands} others={others} />;
}

export default function NewFichaPage() {
  return (
    <>
      <TopBar />
      <main className="wrap wide">
        <div className="lead">
          <Link href="/fichas" className="back">
            ← Fichas
          </Link>
          <h1>Crear ficha</h1>
          <p className="muted">Escribe los datos del modelo. Al crear la ficha podrás subir sus imágenes.</p>
        </div>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <NewFicha />
        </Suspense>
      </main>
    </>
  );
}

import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { listBrands } from "@/features/fichas/data";
import { AddBrandForm } from "@/features/marcas/add-brand-form";
import { BrandRow } from "@/features/marcas/brand-row";
import { MIN_SIZE, formatSize } from "@/lib/images/sizes";

export const metadata: Metadata = { title: "Marcas · Brochures La Nuit" };
// Procesar un logo grande puede tardar unos segundos.
export const maxDuration = 60;

async function BrandList() {
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Las marcas se ven en staging.</p>;
  }
  const brands = await listBrands();
  if (brands.length === 0) return <p className="card muted">Todavía no hay marcas. Agrega la primera arriba.</p>;
  return (
    <ul className="list card">
      {brands.map((b) => (
        <BrandRow key={b.id} brand={b} />
      ))}
    </ul>
  );
}

export default function BrandsPage() {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <div className="lead">
          <h1>Marcas</h1>
          <p className="muted">
            El logo de cada marca va bajo la foto del modelo y en la introducción del brochure. Sin logo, se escribe el nombre de la marca.
          </p>
        </div>
        <section className="card">
          <h2>Agregar marca</h2>
          <AddBrandForm />
          <p className="small muted">
            Para los logos: mejor PNG con fondo transparente, de al menos {formatSize(MIN_SIZE.logo)}. Así se ven bien sobre el fondo claro del
            brochure.
          </p>
        </section>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <BrandList />
        </Suspense>
      </main>
    </>
  );
}

import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { Unavailable } from "@/components/unavailable";
import { BrochuresBrowser } from "@/features/brochures/brochures-browser";
import { listBrochuresAdmin } from "@/features/brochures/data";
import { monthOptions } from "@/features/brochures/months";
import { NewBrochureForm } from "@/features/brochures/new-brochure-form";

export const metadata: Metadata = { title: "Brochures · Brochures La Nuit" };

const editedFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

async function BrochureList({ searchParams }: { searchParams: PageProps<"/brochures">["searchParams"] }) {
  await connection();
  const startOpen = (await searchParams).crear === "1";
  if (!process.env.DATABASE_URL) {
    return <Unavailable />;
  }
  const items = await listBrochuresAdmin();
  return (
    <>
      <NewBrochureForm key={startOpen ? "abierto" : "cerrado"} months={monthOptions(12)} startOpen={startOpen} />
      {items.length === 0 ? (
        <p className="card muted">Todavía no hay brochures. Crea el primero.</p>
      ) : (
        <BrochuresBrowser
          rows={items.map(({ meta, data, publishedVersion, updatedAt }) => ({ meta, data, edited: editedFormat.format(updatedAt), live: publishedVersion !== null }))}
          months={monthOptions(12)}
        />
      )}
    </>
  );
}

export default function BrochuresPage({ searchParams }: PageProps<"/brochures">) {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <div className="lead">
          <h1>Brochures</h1>
          <p className="muted">Arma el brochure del mes o uno para un cliente con las fichas completas. Duplícalo para el mes siguiente, o para el mismo mes si quieres comparar varias opciones y publicar la mejor.</p>
        </div>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <BrochureList searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { findTwins, listFichas } from "@/features/fichas/data";
import { FichasBrowser } from "@/features/fichas/fichas-browser";
import { LoadModelsButton } from "@/features/fichas/load-models-button";
import { fichaStatus, fullName } from "@/features/fichas/status";

async function FichasList() {
  // Siempre a pedido: la lista cambia cada vez que se guarda una ficha o una foto.
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Las fichas se ven en staging.</p>;
  }
  const all = await listFichas();

  if (all.length === 0) {
    return (
      <div className="card">
        <h2>Todavía no hay fichas</h2>
        <p className="muted">Crea la primera ficha, carga las fichas de los brochures de Canva con Carga inicial, o carga 5 modelos de muestra.</p>
        <div className="row">
          <Link href="/fichas/nueva" className="btn">
            Crear ficha
          </Link>
          <LoadModelsButton />
        </div>
      </div>
    );
  }

  const twins = findTwins(all.map((f) => ({ id: f.id, name: fullName(f), body: f.body })));
  return (
    <FichasBrowser
      rows={all.map((f) => ({
        id: f.id,
        name: f.name,
        variant: f.variant,
        brand: f.brand,
        category: f.category,
        designer: f.designer,
        thumb: f.photos.ambiente?.screenUrl ?? null,
        ...fichaStatus(f),
        twin: twins.get(f.id) ?? null,
      }))}
    />
  );
}

function ListSkeleton() {
  return <div className="card skeleton" aria-busy="true" />;
}

export default function FichasPage() {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <div className="row between">
          <div className="lead">
            <h1>Fichas</h1>
            <p className="muted">Una ficha guarda el texto y las imágenes de un modelo. La creas una vez y la usas en todos los brochures.</p>
          </div>
          <div className="row">
            <Link href="/carga-inicial" className="btn ghost">
              Carga inicial
            </Link>
            <Link href="/fichas/nueva" className="btn">
              Crear ficha
            </Link>
          </div>
        </div>
        <Suspense fallback={<ListSkeleton />}>
          <FichasList />
        </Suspense>
      </main>
    </>
  );
}

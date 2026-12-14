import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { listFichas } from "@/features/fichas/data";
import { LoadModelsButton } from "@/features/fichas/load-models-button";
import { missingForBrochure } from "@/lib/db/validation";

async function FichasList() {
  // Siempre a pedido: la lista cambia cada vez que se carga una ficha o una foto.
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Las fichas se ven en staging.</p>;
  }
  const fichas = await listFichas();

  if (fichas.length === 0) {
    return (
      <div className="card">
        <h2>Todavía no hay fichas</h2>
        <p className="muted">Carga los 5 modelos de la fase 1 (Invisible, Tolomeo, Impulse, Cabildo y Gamma) con sus textos del brochure de noviembre. Después subes las fotos de cada uno.</p>
        <LoadModelsButton />
      </div>
    );
  }

  return (
    <ul className="list card">
      {fichas.map((f) => {
        const missing = missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null });
        return (
          <li key={f.id} className="list-row">
            <div className="list-thumb">
              {f.photos.ambiente ? (
                // eslint-disable-next-line @next/next/no-img-element -- miniatura de una foto ya optimizada
                <img src={f.photos.ambiente.screenUrl} alt="" />
              ) : null}
            </div>
            <div className="list-main">
              <Link href={`/fichas/${f.id}`} className="list-title">
                {f.name}
              </Link>
              <span className="muted small">{f.brand}</span>
            </div>
            <div className="chips">
              {missing.length === 0 ? <span className="chip ok">Completa</span> : <span className="chip warn">Falta {missing.join(" y ")}</span>}
              {f.photos.dibujo && <span className="chip">Con dibujo</span>}
              {f.photos.producto && <span className="chip">Con foto de producto</span>}
            </div>
            <Link href={`/fichas/${f.id}`} className="btn ghost">
              {f.photos.ambiente ? "Ver fotos" : "Subir fotos"}
            </Link>
          </li>
        );
      })}
    </ul>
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
        <div className="lead">
          <h1>Fichas</h1>
          <p className="muted">Una ficha guarda el texto y las imágenes de un modelo. La creas una vez y la usas en todos los brochures.</p>
        </div>
        <Suspense fallback={<ListSkeleton />}>
          <FichasList />
        </Suspense>
      </main>
    </>
  );
}

import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { findTwins, listFichas } from "@/features/fichas/data";
import { LoadModelsButton } from "@/features/fichas/load-models-button";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS, missingForBrochure } from "@/lib/db/validation";

type Category = (typeof CATEGORIES)[number];

async function FichasList({ searchParams }: { searchParams: PageProps<"/fichas">["searchParams"] }) {
  // Siempre a pedido: la lista cambia cada vez que se guarda una ficha o una foto.
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Las fichas se ven en staging.</p>;
  }
  const { tipo } = await searchParams;
  const active = CATEGORIES.includes(tipo as Category) ? (tipo as Category) : null;
  const all = await listFichas();

  if (all.length === 0) {
    return (
      <div className="card">
        <h2>Todavía no hay fichas</h2>
        <p className="muted">
          Crea la primera ficha, o carga los 5 modelos de la fase 1 (Invisible, Tolomeo, Impulse, Cabildo y Gamma) con sus textos del brochure de
          noviembre.
        </p>
        <div className="row">
          <Link href="/fichas/nueva" className="btn">
            Crear ficha
          </Link>
          <LoadModelsButton />
        </div>
      </div>
    );
  }

  const twins = findTwins(all);
  const shown = active ? all.filter((f) => f.category === active) : all;
  const countOf = (c: Category | null) => (c ? all.filter((f) => f.category === c).length : all.length);

  return (
    <>
      <nav className="filter" aria-label="Filtrar por tipo de luminaria">
        {[null, ...CATEGORIES].map((c) => (
          <Link key={c ?? "todas"} href={c ? `/fichas?tipo=${c}` : "/fichas"} aria-current={c === active ? "page" : undefined}>
            {c ? CATEGORY_LABELS[c] : "Todas"} <span className="muted">{countOf(c)}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="card muted">Todavía no hay fichas de {CATEGORY_LABELS[active!].toLowerCase()}.</p>
      ) : (
        <ul className="list card">
          {shown.map((f) => {
            const missing = missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null });
            const twin = twins.get(f.id);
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
                    {f.variant && <span className="muted"> {f.variant}</span>}
                  </Link>
                  <span className="muted small">
                    {f.brand} · {CATEGORY_LABELS[f.category]}
                  </span>
                </div>
                <div className="chips">
                  {missing.length === 0 ? <span className="chip ok">Completa</span> : <span className="chip warn">Falta {missing.join(" y ")}</span>}
                  {twin && <span className="chip warn">Mismo texto que {twin}</span>}
                </div>
                <Link href={`/fichas/${f.id}`} className="btn ghost">
                  Editar
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function ListSkeleton() {
  return <div className="card skeleton" aria-busy="true" />;
}

export default function FichasPage({ searchParams }: PageProps<"/fichas">) {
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
          <FichasList searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

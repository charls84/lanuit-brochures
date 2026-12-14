import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { findTwins, listFichas } from "@/features/fichas/data";
import { LoadModelsButton } from "@/features/fichas/load-models-button";
import { fichaStatus, fullName } from "@/features/fichas/status";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS } from "@/lib/db/validation";

type Category = (typeof CATEGORIES)[number];
const VIEWS = { incompletas: "Por completar", foto: "Foto pequeña" } as const;
type View = keyof typeof VIEWS;

/** Para buscar sin importar tildes ni mayúsculas. */
const fold = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

async function FichasList({ searchParams }: { searchParams: PageProps<"/fichas">["searchParams"] }) {
  // Siempre a pedido: la lista cambia cada vez que se guarda una ficha o una foto.
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Las fichas se ven en staging.</p>;
  }
  const params = await searchParams;
  const tipo = CATEGORIES.includes(params.tipo as Category) ? (params.tipo as Category) : null;
  const ver = typeof params.ver === "string" && params.ver in VIEWS ? (params.ver as View) : null;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 60) : "";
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
  const rows = all.map((f) => ({ f, ...fichaStatus(f), twin: twins.get(f.id) }));
  const matches = (r: (typeof rows)[number], t: Category | null, v: View | null) =>
    (!t || r.f.category === t) &&
    (!v || (v === "incompletas" ? r.missing.length > 0 : r.smallPhoto)) &&
    (!q || fold(`${fullName(r.f)} ${r.f.brand} ${r.f.designer ?? ""}`).includes(fold(q)));
  const shown = rows.filter((r) => matches(r, tipo, ver));
  const href = (t: Category | null, v: View | null) => {
    const sp = new URLSearchParams();
    if (t) sp.set("tipo", t);
    if (v) sp.set("ver", v);
    if (q) sp.set("q", q);
    return sp.size ? `/fichas?${sp}` : "/fichas";
  };

  return (
    <>
      <form className="search" action="/fichas" role="search">
        {tipo && <input type="hidden" name="tipo" value={tipo} />}
        {ver && <input type="hidden" name="ver" value={ver} />}
        <label htmlFor="buscar" className="sr-only">
          Buscar ficha
        </label>
        <input id="buscar" type="search" name="q" defaultValue={q} placeholder="Buscar por modelo, marca o diseñador" />
        <button type="submit" className="btn ghost">
          Buscar
        </button>
        {q && (
          <Link href={tipo || ver ? `/fichas?${new URLSearchParams({ ...(tipo ? { tipo } : {}), ...(ver ? { ver } : {}) })}` : "/fichas"} className="small">
            Quitar búsqueda
          </Link>
        )}
      </form>

      <div className="filters">
        <nav className="filter" aria-label="Filtrar por tipo de luminaria">
          {[null, ...CATEGORIES].map((c) => (
            <Link key={c ?? "todas"} href={href(c, ver)} aria-current={c === tipo ? "page" : undefined}>
              {c ? CATEGORY_LABELS[c] : "Todas"} <span className="muted">{rows.filter((r) => matches(r, c, ver)).length}</span>
            </Link>
          ))}
        </nav>
        <nav className="filter" aria-label="Filtrar por estado">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <Link key={v} href={href(tipo, ver === v ? null : v)} aria-current={ver === v ? "page" : undefined}>
              {VIEWS[v]} <span className="muted">{rows.filter((r) => matches(r, tipo, v)).length}</span>
            </Link>
          ))}
        </nav>
      </div>

      {shown.length === 0 ? (
        <p className="card muted">Ninguna ficha coincide con lo que buscas. Prueba con otro nombre o quita los filtros.</p>
      ) : (
        <ul className="list card">
          {shown.map(({ f, missing, smallPhoto, twin }) => (
            <li key={f.id} className="list-row">
              <div className="list-thumb">
                {f.photos.ambiente ? (
                  // eslint-disable-next-line @next/next/no-img-element -- miniatura de una foto ya optimizada
                  <img src={f.photos.ambiente.screenUrl} alt="" loading="lazy" />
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
                {smallPhoto && <span className="chip warn">Foto pequeña</span>}
                {twin && <span className="chip warn">Mismo texto que {twin}</span>}
              </div>
              <Link href={`/fichas/${f.id}`} className="btn ghost" aria-label={`Editar ${fullName(f)}`}>
                Editar
              </Link>
            </li>
          ))}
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

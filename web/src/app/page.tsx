import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { coverLine, periodLabel } from "@/features/brochure/pages";
import { listBrochureSummaries } from "@/features/brochures/data";
import { listFichas } from "@/features/fichas/data";
import { fichaStatus } from "@/features/fichas/status";
import { checkDatabase } from "@/lib/db/health";

const STATUS: Record<string, string> = { borrador: "Borrador", en_revision: "En revisión", aprobado: "Aprobado", publicado: "Publicado" };

async function Dashboard() {
  await connection();
  const health = await checkDatabase();
  if (!health.ok) {
    return (
      <div className="card">
        <div className="row">
          <h2>Base de datos</h2>
          <span className="chip warn">{health.reason === "sin-conexion" ? "Sin conexión" : "No responde"}</span>
        </div>
        <p className="muted">
          {health.reason === "sin-conexion"
            ? "Este ambiente no tiene una base de datos conectada. En el computador es normal: las claves solo están en Vercel."
            : "No pudimos consultar la base de datos. Revisa en Vercel que la base esté conectada a este ambiente y vuelve a cargar la página."}
        </p>
      </div>
    );
  }
  if (health.missing.length > 0) {
    return (
      <div className="card">
        <div className="row">
          <h2>Base de datos</h2>
          <span className="chip warn">Faltan tablas</span>
        </div>
        <p className="muted">Faltan {health.missing.join(", ")}. Se crean en el próximo despliegue de este ambiente.</p>
      </div>
    );
  }

  const [brochures, fichas] = await Promise.all([listBrochureSummaries(), listFichas()]);
  const status = fichas.map(fichaStatus);
  const incomplete = status.filter((s) => s.missing.length > 0).length;
  const small = status.filter((s) => s.smallPhoto).length;
  const published = brochures.filter((b) => b.publishedVersion !== null).length;
  const pending = brochures.filter((b) => b.meta.status !== "publicado" && b.publishedVersion !== null).length;

  return (
    <div className="grid">
      <section className="card" aria-labelledby="h-brochures">
        <div className="row between">
          <h2 id="h-brochures">Brochures</h2>
          <span className="small muted">
            {published} {published === 1 ? "publicado" : "publicados"} · {brochures.length - published} en borrador
          </span>
        </div>
        {brochures.length === 0 ? (
          <p className="muted">Todavía no hay brochures. Crea el primero con las fichas completas.</p>
        ) : (
          <ul className="mini-list">
            {brochures.slice(0, 4).map((b) => (
              <li key={b.meta.id}>
                <Link href={`/brochures/${b.meta.id}`}>
                  {coverLine(b.meta)} · {periodLabel(b.meta.period)}
                </Link>
                <span className="chips">
                  <span className={`chip ${b.meta.status === "publicado" ? "ok" : ""}`}>{STATUS[b.meta.status] ?? b.meta.status}</span>
                  {b.meta.status !== "publicado" && b.publishedVersion !== null && <span className="chip warn">Cambios sin publicar</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {pending > 0 && (
          <p className="small muted">
            {pending === 1 ? "Un brochure tiene" : `${pending} brochures tienen`} cambios que los clientes todavía no ven.
          </p>
        )}
        <div className="row">
          <Link className="btn" href="/brochures">
            Ir a Brochures
          </Link>
        </div>
      </section>

      <section className="card" aria-labelledby="h-fichas">
        <div className="row between">
          <h2 id="h-fichas">Fichas</h2>
          <span className="small muted">{fichas.length} en total</span>
        </div>
        {fichas.length === 0 ? (
          <p className="muted">Todavía no hay fichas. Créalas una por una o usa Carga inicial para traer las de los brochures de Canva.</p>
        ) : (
          <ul className="mini-list">
            <li>
              <span>Listas para usar en un brochure</span>
              <strong>{fichas.length - incomplete}</strong>
            </li>
            <li>
              {incomplete > 0 ? <Link href="/fichas?ver=incompletas">Por completar (falta texto o foto)</Link> : <span>Por completar</span>}
              <strong>{incomplete}</strong>
            </li>
            <li>
              {small > 0 ? <Link href="/fichas?ver=foto">Con foto pequeña, por cambiar</Link> : <span>Con foto pequeña</span>}
              <strong>{small}</strong>
            </li>
          </ul>
        )}
        <div className="row">
          <Link className="btn" href="/fichas">
            Ir a Fichas
          </Link>
          <Link className="btn ghost" href="/fichas/nueva">
            Crear ficha
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <div className="lead">
          <h1>Brochures La Nuit</h1>
          <p className="muted">Arma el brochure del mes o uno para un cliente, y publícalo como link y como PDF.</p>
        </div>
        <Suspense
          fallback={
            <div className="grid" aria-busy="true">
              <div className="card skeleton" />
              <div className="card skeleton" />
            </div>
          }
        >
          <Dashboard />
        </Suspense>
        <p className="small muted">
          Referencia: <Link href="/prototipo">prototipo inicial</Link>, con datos de muestra.
        </p>
      </main>
    </>
  );
}

"use client";

/* eslint-disable @next/next/no-img-element -- miniaturas de fotos ya optimizadas */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FacetSelect, fold, uniqueOptions } from "@/components/facet-select";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS } from "@/lib/db/validation";

type Category = (typeof CATEGORIES)[number];
export type FichaRow = { id: string; name: string; variant: string | null; brand: string; category: Category; designer: string | null; thumb: string | null; missing: string[]; smallPhoto: boolean; /** Otra ficha con el mismo texto. */ twin: string | null };

const VIEWS = { incompletas: "Por completar", foto: "Foto borrosa" } as const;
/** Cuántas se muestran de una vez: la lista completa es larga, sobre todo en el celular. */
const STEP = 24;
type View = keyof typeof VIEWS;
type Filters = { tipo: string; marca: string; ver: string; q: string };

const passes = (r: FichaRow, f: Filters) =>
  (!f.tipo || r.category === f.tipo) &&
  (!f.marca || r.brand === f.marca) &&
  (!f.ver || (f.ver === "incompletas" ? r.missing.length > 0 : r.smallPhoto)) &&
  (!f.q.trim() || fold(`${r.name} ${r.variant ?? ""} ${r.brand} ${r.designer ?? ""}`).includes(fold(f.q.trim())));

/**
 * Lista de fichas con filtros que se combinan y se aplican al instante.
 * Los filtros quedan en la dirección: se puede volver atrás o compartir una lista ya filtrada.
 */
export function FichasBrowser({ rows }: { rows: FichaRow[] }) {
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  const tipo = CATEGORIES.includes(get("tipo") as Category) ? get("tipo") : "";
  const ver = get("ver") in VIEWS ? get("ver") : "";
  const marca = rows.some((r) => r.brand === get("marca")) ? get("marca") : "";
  // El texto se escribe en su propio estado y pasa a la dirección con una pausa, para no trabar el teclado.
  const urlQ = get("q");
  const [q, setQ] = useState(urlQ);
  const [seenQ, setSeenQ] = useState(urlQ);
  const [writtenQ, setWrittenQ] = useState<string | null>(null);
  if (urlQ !== seenQ) {
    setSeenQ(urlQ);
    // Si el cambio no lo escribió este campo (volver atrás, pulsar el menú), manda la dirección.
    if (urlQ === writtenQ) setWrittenQ(null);
    else setQ(urlQ);
  }
  const filters: Filters = { tipo, marca, ver, q };

  function write(next: Partial<Filters>) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, ...next })) if (v.trim()) sp.set(k, v.trim());
    window.history.replaceState(null, "", sp.size ? `/fichas?${sp}` : "/fichas");
  }
  useEffect(() => {
    if (q.trim() === urlQ) return;
    const timer = setTimeout(() => {
      if (window.location.pathname !== "/fichas") return;
      const sp = new URLSearchParams(window.location.search);
      setWrittenQ(q.trim());
      if (q.trim()) sp.set("q", q.trim());
      else sp.delete("q");
      window.history.replaceState(null, "", sp.size ? `/fichas?${sp}` : "/fichas");
    }, 350);
    return () => clearTimeout(timer);
  }, [q, urlQ]);

  const count = (over: Partial<Filters>) => rows.filter((r) => passes(r, { ...filters, ...over })).length;
  const shown = rows.filter((r) => passes(r, filters));
  const [limit, setLimit] = useState(STEP);
  const active = Boolean(tipo || marca || ver || q.trim());

  return (
    <>
      <div className="search" role="search">
        <label htmlFor="buscar" className="sr-only">
          Buscar ficha
        </label>
        <input id="buscar" type="search" value={q} placeholder="Buscar por modelo, marca o diseñador" onChange={(e) => setQ(e.target.value)} />
        <FacetSelect label="Filtrar por marca" all="Todas las marcas" value={marca} options={uniqueOptions(rows, (r) => r.brand)} count={(v) => count({ marca: v })} onChange={(v) => write({ marca: v })} />
        <span className="small muted" role="status">
          {shown.length} de {rows.length} fichas
        </span>
        {active && (
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              setQ("");
              window.history.replaceState(null, "", "/fichas");
            }}
          >
            Quitar filtros
          </button>
        )}
      </div>

      <div className="filters">
        <div className="filter" role="group" aria-label="Filtrar por tipo de luminaria">
          {["", ...CATEGORIES].map((c) => (
            <button key={c || "todas"} type="button" aria-pressed={tipo === c} onClick={() => write({ tipo: c })}>
              {c ? CATEGORY_LABELS[c as Category] : "Todas"} <span className="muted">{count({ tipo: c })}</span>
            </button>
          ))}
        </div>
        <div className="filter" role="group" aria-label="Filtrar por estado">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <button key={v} type="button" aria-pressed={ver === v} onClick={() => write({ ver: ver === v ? "" : v })}>
              {VIEWS[v]} <span className="muted">{count({ ver: v })}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="card muted">Ninguna ficha coincide con lo que buscas. Prueba con otro nombre o quita los filtros.</p>
      ) : (
        <>
          <ul className="ficha-grid">
            {shown.slice(0, limit).map((r) => (
              <li key={r.id}>
                <Link href={`/fichas/${r.id}`}>
                  <span className="ficha-photo">{r.thumb ? <img src={r.thumb} alt="" loading="lazy" /> : <span className="small muted">Sin foto</span>}</span>
                  <strong>
                    {r.name}
                    {r.variant && <span className="muted"> {r.variant}</span>}
                  </strong>
                  <span className="muted small">
                    {r.brand} · {CATEGORY_LABELS[r.category]}
                  </span>
                </Link>
                {/* Solo se marca lo que hay que atender. */}
                {(r.missing.length > 0 || r.smallPhoto || r.twin) && (
                  <span className="chips">
                    {r.missing.length > 0 && <span className="chip warn">Falta {r.missing.join(" y ")}</span>}
                    {r.smallPhoto && <span className="chip warn">Foto borrosa</span>}
                    {r.twin && <span className="chip warn">Mismo texto que {r.twin}</span>}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {shown.length > limit && (
            <button type="button" className="btn ghost more-btn" onClick={() => setLimit((n) => n + STEP)}>
              Ver más ({shown.length - limit})
            </button>
          )}
        </>
      )}
    </>
  );
}

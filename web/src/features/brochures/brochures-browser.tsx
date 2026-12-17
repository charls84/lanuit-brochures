"use client";

import Link from "next/link";
import { useState } from "react";
import { FacetSelect, fold } from "@/components/facet-select";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { buildPages, periodLabel, typesOf } from "@/features/brochure/pages";
import { brochureName } from "@/features/brochure/texts";
import type { BrochureData } from "@/features/brochure/types";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS } from "@/lib/db/validation";
import { DuplicateButton } from "./duplicate-button";
import type { BrochureMeta } from "./model";

const STATES = { publicado: "Publicado", cambios: "Cambios sin publicar", borrador: "Borrador", retirado: "Retirado" } as const;
type State = keyof typeof STATES;
export type BrochureRow = { meta: BrochureMeta; data: BrochureData; /** Fecha del último cambio, ya escrita. */ edited: string; live: boolean };

const stateOf = (r: BrochureRow): State => (r.meta.retired ? "retirado" : !r.live ? "borrador" : r.meta.status === "publicado" ? "publicado" : "cambios");
const typesIn = (r: BrochureRow): string[] => (r.meta.kind === "demanda" ? ["cliente"] : typesOf(r.meta.category));
/** Filtro para los que van sin fecha. */
const NO_MONTH = "sin";

type Filters = { q: string; state: string; type: string; month: string };
const passes = (r: BrochureRow, f: Filters) =>
  (!f.state || stateOf(r) === f.state) &&
  (!f.type || typesIn(r).includes(f.type)) &&
  (!f.month || (r.meta.period ?? NO_MONTH) === f.month) &&
  // También por los modelos que lleva: "¿en cuál puse Tolomeo?".
  (!f.q.trim() || fold(`${brochureName(r.data)} ${r.meta.clientName ?? ""} ${r.meta.label ?? ""} ${r.data.models.map((m) => `${m.name} ${m.brand}`).join(" ")}`).includes(fold(f.q.trim())));

const NONE: Filters = { q: "", state: "", type: "", month: "" };

export function BrochuresBrowser({ rows }: { rows: BrochureRow[] }) {
  const [f, setF] = useState<Filters>(NONE);
  const set = (patch: Partial<Filters>) => setF((prev) => ({ ...prev, ...patch }));
  const count = (patch: Partial<Filters>) => rows.filter((r) => passes(r, { ...f, ...patch })).length;
  const shown = rows.filter((r) => passes(r, f));
  const active = Object.values(f).some((v) => v.trim());
  const periods = [...new Set(rows.flatMap((r) => (r.meta.period ? [r.meta.period] : [])))].sort().reverse();

  return (
    <>
      {rows.length > 1 && (
        <div className="search" role="search">
          <label htmlFor="b-q" className="sr-only">
            Buscar brochure
          </label>
          <input id="b-q" type="search" value={f.q} placeholder="Buscar por cliente, título o modelo" onChange={(e) => set({ q: e.target.value })} />
          <FacetSelect label="Filtrar por estado" all="Todos los estados" value={f.state} options={Object.entries(STATES).map(([value, label]) => ({ value, label }))} count={(v) => count({ state: v })} onChange={(v) => set({ state: v })} />
          <FacetSelect
            label="Filtrar por tipo"
            all="Todos los tipos"
            value={f.type}
            options={[...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] })), { value: "cliente", label: "De un cliente" }]}
            count={(v) => count({ type: v })}
            onChange={(v) => set({ type: v })}
          />
          <FacetSelect label="Filtrar por mes" all="Todos los meses" value={f.month} options={[...periods.map((p) => ({ value: p, label: periodLabel(p).replace(",", "") })), ...(rows.some((r) => !r.meta.period) ? [{ value: NO_MONTH, label: "Sin mes" }] : [])]} count={(v) => count({ month: v })} onChange={(v) => set({ month: v })} />
          {active && (
            <button type="button" className="text-btn" onClick={() => setF(NONE)}>
              Quitar filtros
            </button>
          )}
        </div>
      )}
      {shown.length === 0 ? (
        <p className="card muted">Ningún brochure coincide con lo que buscas.</p>
      ) : (
        <ul className="b-list">
          {shown.map((r) => {
            const { meta, data } = r;
            const pages = buildPages(data);
            const state = stateOf(r);
            return (
              <li key={meta.id} className="card b-item">
                <Link href={`/brochures/${meta.id}`} className="b-cover" aria-hidden tabIndex={-1}>
                  <BrochureFrame b={data}>
                    <PageView page={pages[0]} b={data} mode="screen" />
                  </BrochureFrame>
                </Link>
                <div className="list-main">
                  <Link href={`/brochures/${meta.id}`} className="list-title">
                    {brochureName(data)}
                  </Link>
                  {meta.label && <span className="option-label">{meta.label}</span>}
                  <span className="small muted">
                    {meta.clientName && `Cliente: ${meta.clientName} · `}
                    {data.models.length} {data.models.length === 1 ? "modelo" : "modelos"} · {pages.length} páginas · editado el {r.edited}
                  </span>
                  <span className="chips">
                    <span className={`chip ${state === "publicado" ? "ok" : state === "cambios" ? "warn" : ""}`}>{STATES[state]}</span>
                  </span>
                </div>
                <div className="row">
                  <Link href={`/brochures/${meta.id}`} className="btn">
                    Abrir
                  </Link>
                  <DuplicateButton meta={meta} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

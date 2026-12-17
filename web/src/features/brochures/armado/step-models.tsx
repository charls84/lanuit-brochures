"use client";

/* eslint-disable @next/next/no-img-element -- fotos ya optimizadas en el almacenamiento */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FacetSelect, fold, uniqueOptions } from "@/components/facet-select";
import { typesOf } from "@/features/brochure/pages";
import { orientation } from "@/features/brochure/photos";
import type { FichaView } from "@/features/fichas/data";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS, missingForBrochure } from "@/lib/db/validation";
import { isComplete, type BrochureMeta, type BuilderState } from "../model";

type Item = BuilderState["items"][number];

export function StepModels({
  meta,
  items,
  fichas,
  pageOf,
  onAdd,
  onRemove,
  onMove,
  onSort,
  onSet,
  onShow,
}: {
  meta: BrochureMeta;
  items: Item[];
  fichas: FichaView[];
  /** Página en la que queda cada modelo. */
  pageOf: Map<string, number | undefined>;
  onAdd: (ids: string[]) => void;
  onRemove: (id: string) => void;
  /** Lleva un modelo a otra posición. Va por modelo y no por posición: al arrastrar rápido llegan varios avisos seguidos. */
  onMove: (id: string, to: number) => void;
  /** Agrupa los modelos por tipo. */
  onSort: () => void;
  onSet: (id: string, patch: Partial<Omit<Item, "fichaId">>) => void;
  onShow: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [brand, setBrand] = useState("");
  const selected = new Set(items.map((i) => i.fichaId));
  const types = meta.kind === "demanda" ? [...CATEGORIES] : typesOf(meta.category);
  const mixed = types.length > 1;
  const ofKind = fichas.filter((f) => types.includes(f.category));
  const filterBy = (t: string, b: string) =>
    ofKind.filter((f) => (!t || f.category === t) && (!b || f.brand === b) && (!query.trim() || fold(`${f.name} ${f.variant ?? ""} ${f.brand}`).includes(fold(query.trim()))));
  const pool = filterBy(type, brand);
  const filtered = Boolean(type || brand || query.trim());
  const addable = pool.filter((f) => isComplete(f) && !selected.has(f.id));

  return (
    <div className="models-grid">
      <section className="card" aria-labelledby="b-modelos">
        <div className="row between">
          <h2 id="b-modelos">{mixed ? "Fichas" : `Fichas de ${CATEGORY_LABELS[types[0]].toLowerCase()}`}</h2>
          {addable.length > 1 && (!mixed || filtered) && (
            <button type="button" className="text-btn" onClick={() => onAdd(addable.map((f) => f.id))}>
              Agregar {filtered ? `estas ${addable.length}` : `todas (${addable.length})`}
            </button>
          )}
        </div>
        <label className="sr-only" htmlFor="b-buscar">
          Buscar modelo o marca
        </label>
        <input id="b-buscar" type="search" className="lib-search" placeholder="Buscar modelo o marca" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="facets">
          {mixed && (
            <FacetSelect label="Filtrar por tipo de luminaria" all="Todos los tipos" value={type} options={types.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))} count={(v) => filterBy(v, brand).length} onChange={setType} />
          )}
          <FacetSelect label="Filtrar por marca" all="Todas las marcas" value={brand} options={uniqueOptions(ofKind, (f) => f.brand)} count={(v) => filterBy(type, v).length} onChange={setBrand} />
        </div>
        {pool.length === 0 ? (
          <p className="muted small">
            {ofKind.length === 0 ? "Todavía no hay fichas de este tipo. " : "Ningún modelo coincide con la búsqueda. "}
            <Link href="/fichas/nueva">Crear ficha</Link>
          </p>
        ) : (
          <ul className="pool">
            {pool.map((f) => {
              const ok = isComplete(f);
              return (
                <li key={f.id} className={`pool-row${ok || selected.has(f.id) ? "" : " off"}`}>
                  <input type="checkbox" id={`pick-${f.id}`} checked={selected.has(f.id)} disabled={!ok && !selected.has(f.id)} onChange={() => (selected.has(f.id) ? onRemove(f.id) : onAdd([f.id]))} />
                  <div className="list-thumb small">{f.photos.ambiente && <img src={f.photos.ambiente.screenUrl} alt="" loading="lazy" />}</div>
                  <label htmlFor={`pick-${f.id}`} className="list-main">
                    <strong>
                      {f.name}
                      {f.variant && <span className="muted"> {f.variant}</span>}
                    </strong>
                    <span className="small muted">
                      {f.brand}
                      {mixed && ` · ${CATEGORY_LABELS[f.category]}`}
                    </span>
                    {!ok && <Missing f={f} />}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="b-orden">
        <div className="row between">
          <h2 id="b-orden">En el brochure</h2>
          <span className="small muted">
            {items.length} {items.length === 1 ? "modelo" : "modelos"}
          </span>
        </div>
        {items.length === 0 ? <p className="empty-drop muted small">Marca los modelos de la lista. Aparecen aquí en el orden del brochure.</p> : <Chosen {...{ items, fichas, pageOf, onRemove, onMove, onSort, onSet, onShow }} />}
      </section>
    </div>
  );
}

function Missing({ f }: { f: FichaView }) {
  return (
    <span className="small warn-text">
      Falta {missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null }).join(" y ")}. <Link href={`/fichas/${f.id}`}>Completar ficha</Link>
    </span>
  );
}

/** La ficha tiene foto vertical y horizontal: se puede elegir la forma de su página. */
function hasBothShapes(f: FichaView): boolean {
  const main = orientation({ ambient: f.photos.ambiente });
  return main === "vertical" ? f.formats.horizontal.photo !== null : f.formats.vertical.photo !== null || f.formats.alta.photo !== null;
}

/** Los modelos elegidos, en orden. Se arrastran desde el asa (mouse o dedo) o se mueven con las flechas del teclado. */
function Chosen({ items, fichas, pageOf, onRemove, onMove, onSort, onSet, onShow }: Pick<Parameters<typeof StepModels>[0], "items" | "fichas" | "pageOf" | "onRemove" | "onMove" | "onSort" | "onSet" | "onShow">) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<string | null>(null);
  // Se ofrece agrupar solo si los tipos están mezclados.
  const order = items.flatMap((i) => fichas.find((f) => f.id === i.fichaId)?.category ?? []);
  const scattered = order.some((c, i) => i > 0 && c !== order[i - 1] && order.indexOf(c) < i);

  useEffect(() => {
    if (!drag) return;
    const onPointerMove = (e: PointerEvent) => {
      const el = list.current;
      if (!el) return;
      // Posición nueva: cuántas de las otras filas quedan por encima del puntero.
      const rows = [...el.children] as HTMLElement[];
      const to = rows.filter((row) => {
        const r = row.getBoundingClientRect();
        return row.dataset.id !== drag && e.clientY > r.top + r.height / 2;
      }).length;
      if (rows[to]?.dataset.id !== drag) onMove(drag, to);
      const box = el.getBoundingClientRect();
      if (e.clientY < box.top + 36) el.scrollTop -= 12;
      if (e.clientY > box.bottom - 36) el.scrollTop += 12;
    };
    const end = () => setDrag(null);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [drag, onMove]);

  return (
    <>
      <ol className={`order${drag ? " dragging" : ""}`} ref={list}>
        {items.map((item, i) => {
          const f = fichas.find((x) => x.id === item.fichaId);
          if (!f) return null;
          return (
            <li key={item.fichaId} data-id={item.fichaId} className={`order-row${drag === item.fichaId ? " held" : ""}`}>
              <button
                type="button"
                className="grip"
                aria-label={`Mover ${f.name}, posición ${i + 1} de ${items.length}. Usa las flechas arriba y abajo.`}
                title="Arrastra para ordenar"
                onPointerDown={(e) => {
                  if (e.button === 0) setDrag(item.fichaId);
                }}
                onKeyDown={(e) => {
                  const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : -1;
                  if (to < 0 || to >= items.length) return;
                  e.preventDefault();
                  onMove(item.fichaId, to);
                }}
              >
                <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden fill="currentColor">
                  {[2, 8, 14].map((y) => (
                    <g key={y}>
                      <circle cx="2" cy={y} r="1.5" />
                      <circle cx="8" cy={y} r="1.5" />
                    </g>
                  ))}
                </svg>
              </button>
              <div className="list-thumb small">{f.photos.ambiente && <img src={f.photos.ambiente.screenUrl} alt="" />}</div>
              <div className="list-main">
                <button type="button" className="name-btn" onClick={() => onShow(f.id)} title="Ver su página">
                  {f.name} {f.variant && <span className="muted">{f.variant}</span>} <span className="small muted">pág. {pageOf.get(f.id)}</span>
                </button>
                <span className="order-flags">
                  <label className="chk small">
                    <input type="checkbox" checked={item.featured} onChange={(e) => onSet(f.id, { featured: e.target.checked })} /> Foto a página completa
                  </label>
                  <label className="chk small">
                    <input type="checkbox" checked={item.comingSoon} onChange={(e) => onSet(f.id, { comingSoon: e.target.checked })} /> Llega pronto
                  </label>
                  {hasBothShapes(f) && (
                    <label className="small layout-pick">
                      Página{" "}
                      <select value={item.layout ?? ""} onChange={(e) => onSet(f.id, { layout: (e.target.value || null) as Item["layout"] })}>
                        <option value="">Automática</option>
                        <option value="vertical">Vertical</option>
                        <option value="horizontal">Horizontal</option>
                      </select>
                    </label>
                  )}
                </span>
                {!isComplete(f) && <Missing f={f} />}
              </div>
              <button type="button" className="icon-btn" onClick={() => onRemove(f.id)} aria-label={`Quitar ${f.name}`} title="Quitar">
                ×
              </button>
            </li>
          );
        })}
      </ol>
      <p className="help">
        Arrastra para cambiar el orden. El índice y la numeración se arman solos.{" "}
        {scattered && (
          <button type="button" className="text-btn" onClick={onSort}>
            Agrupar por tipo
          </button>
        )}
      </p>
    </>
  );
}

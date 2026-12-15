"use client";

/* eslint-disable @next/next/no-img-element -- miniaturas de fotos ya optimizadas en el almacenamiento */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { useUnsavedGuard } from "@/lib/use-unsaved-guard";
import { BrochureFrame, BrochurePages, PageView } from "@/features/brochure/brochure-pages";
import { COMBOS, TEXT_FONTS, TITLE_FONTS, comboOf, type ComboKey } from "@/features/brochure/fonts";
import { ACCENTS, TEMPLATES, type AccentKey, type TemplateKey } from "@/features/brochure/look";
import { buildPages, cutoffLabel } from "@/features/brochure/pages";
import type { BrochureData, BrochureSettings } from "@/features/brochure/types";
import type { AssetView, FichaView } from "@/features/fichas/data";
import type { Framing } from "@/lib/db/schema";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS, missingForBrochure } from "@/lib/db/validation";
import { MIN_SIZE, ambientMinimum, formatSize, isLargeEnough, slotMinimum, type Size } from "@/lib/images/sizes";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import type { VersionSummary } from "@/features/brochure/data";
import { registerLibraryPhoto } from "@/features/biblioteca/actions";
import { deleteBrochure, publishBrochure, saveBrochure, startChanges } from "./actions";
import type { LibraryChoice } from "./data";

const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeStyle: "short", timeZone: "America/Bogota" });
import { SLOTS, SLOT_LABELS, assemble, isComplete, type BrochureMeta, type BuilderState, type Slot } from "./model";

type Category = (typeof CATEGORIES)[number];
const CENTER: Framing = { x: 50, y: 50, zoom: 1 };
const SLOT_HELP: Record<Slot, string> = {
  cover: "Si la contraportada queda en automática, repite esta foto.",
  back: "Va detrás de los datos de contacto, a página completa.",
  intro: "Va junto al texto de introducción.",
  index: "Va junto a la lista de modelos.",
};

function sizeOf(a: AssetView | null | undefined): Size | null {
  return a?.width && a.height ? { width: a.width, height: a.height } : null;
}

export function BrochureBuilder({
  meta,
  title,
  initial,
  settings,
  fichas,
  ownPhotos: initialOwn,
  library: initialLibrary,
  versions,
  published,
}: {
  meta: BrochureMeta;
  title: string;
  initial: BuilderState;
  settings: BrochureSettings;
  fichas: FichaView[];
  ownPhotos: AssetView[];
  library: LibraryChoice[];
  /** Versiones publicadas, de la más reciente a la más antigua. */
  versions: VersionSummary[];
  /** Última versión publicada, tal como la ven los clientes. */
  published: BrochureData | null;
}) {
  const router = useRouter();
  const [s, setS] = useState<BuilderState>(initial);
  const [ownPhotos] = useState<AssetView[]>(initialOwn);
  const [library, setLibrary] = useState<LibraryChoice[]>(initialLibrary);
  const [slot, setSlot] = useState<Slot>("cover");
  const [filter, setFilter] = useState<Category | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [upload, setUpload] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [bigOpen, setBigOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = meta.status === "publicado";
  const latest = versions[0] ?? null;
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [publishing, startPublish] = useTransition();
  const [pdfState, setPdfState] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fichaMap = useMemo(() => new Map(fichas.map((f) => [f.id, f])), [fichas]);
  const slotImages = useMemo(() => {
    const map = new Map<string, AssetView>();
    for (const f of fichas) if (f.photos.ambiente) map.set(f.photos.ambiente.id, f.photos.ambiente);
    for (const p of ownPhotos) map.set(p.id, p);
    for (const p of library) map.set(p.id, p);
    return map;
  }, [fichas, ownPhotos, library]);

  // Publicado y sin cambios en curso: se muestra la versión congelada, que es la que ven los clientes
  // (las fichas pudieron cambiar después de publicar).
  const brochure = meta.status === "publicado" && published ? published : assemble(meta, settings, fichaMap, slotImages, s);
  const pages = buildPages(brochure);
  // El índice puede ocupar varias páginas: se juntan sus filas para saber en qué página queda cada modelo.
  const indexEntries = pages.flatMap((p) => (p.type === "index" ? p.entries : []));
  const pageOf = new Map(brochure.models.map((m, i) => [m.fichaId, indexEntries[i]?.page]));

  // Se compara como lo guarda el servidor (sin espacios sobrantes): así el aviso desaparece al guardar.
  const clean = (x: BuilderState) => ({ ...x, quoteText: x.quoteText.trim(), quoteAuthor: x.quoteAuthor.trim() });
  const unsaved = JSON.stringify(clean(s)) !== JSON.stringify(clean(initial));
  useUnsavedGuard(unsaved);

  const update = (patch: Partial<BuilderState>) => {
    setS((prev) => ({ ...prev, ...patch }));
    setStatus(null);
  };
  const selected = new Set(s.items.map((i) => i.fichaId));
  const pool = fichas.filter((f) => (meta.kind === "mensual" ? f.category === meta.category : !filter || f.category === filter));

  function toggle(fichaId: string) {
    update({ items: selected.has(fichaId) ? s.items.filter((i) => i.fichaId !== fichaId) : [...s.items, { fichaId, featured: false, comingSoon: false }] });
  }
  function setItem(fichaId: string, patch: { featured?: boolean; comingSoon?: boolean }) {
    update({ items: s.items.map((i) => (i.fichaId === fichaId ? { ...i, ...patch } : i)) });
  }
  function move(index: number, delta: number) {
    const items = [...s.items];
    const [item] = items.splice(index, 1);
    items.splice(index + delta, 0, item);
    update({ items });
  }

  // Foto de la página elegida: la propia, la de un modelo elegido, o la automática.
  const current = s[slot];
  const autoPage = pages.find((p) => p.type === (slot === "cover" ? "cover" : slot));
  const autoImage = autoPage && "photo" in autoPage ? autoPage.photo : null;
  const currentAsset = current ? slotImages.get(current.assetId) : null;
  const currentFicha = current ? fichas.find((f) => f.photos.ambiente?.id === current.assetId) : null;
  const currentLibrary = current ? library.find((p) => p.id === current.assetId) : null;
  const slotMin = slotMinimum(slot, s.template);
  const shownSize = currentAsset ? sizeOf(currentAsset) : autoImage?.image.width && autoImage.image.height ? { width: autoImage.image.width, height: autoImage.image.height } : null;

  function chooseSlot(assetId: string | null) {
    if (!assetId) return update({ [slot]: null } as Partial<BuilderState>);
    const ficha = fichas.find((f) => f.photos.ambiente?.id === assetId);
    update({ [slot]: { assetId, framing: ficha?.framing ?? CENTER } } as Partial<BuilderState>);
  }
  function setFraming(framing: Framing) {
    if (current) update({ [slot]: { ...current, framing } } as Partial<BuilderState>);
  }

  async function onSlotFile(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) return setUpload(problem);
    try {
      setUpload("Subiendo foto… 0 %");
      const url = await uploadImage({ file, folder: "biblioteca/foto", payload: { target: "biblioteca", kind: "portada" }, onProgress: (p) => setUpload(`Subiendo foto… ${p} %`) });
      setUpload("Preparando la foto…");
      const title = file.name.replace(/.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      const result = await registerLibraryPhoto({ url, title: title ? title.charAt(0).toUpperCase() + title.slice(1) : undefined });
      if (!result.ok) return setUpload(result.message);
      const { assetId, title: savedTitle, ...rest } = result.photo;
      setLibrary((prev) => [{ ...rest, id: assetId, title: savedTitle }, ...prev]);
      update({ [slot]: { assetId, framing: CENTER } } as Partial<BuilderState>);
      setUpload("Foto agregada a la biblioteca y elegida para esta página.");
    } catch (error) {
      console.error(error);
      setUpload("No pudimos subir la foto. Revisa tu conexión y vuelve a intentarlo.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function onSave() {
    startSave(async () => {
      const result = await saveBrochure(meta.id, s);
      setStatus({ ok: result.ok, message: result.message });
    });
  }

  function onPublish() {
    startPublish(async () => {
      const result = await publishBrochure(meta.id);
      setConfirmPublish(false);
      setStatus({ ok: result.ok, message: result.message });
      if (!result.ok) return;
      // El PDF de la versión se genera ahora, para que el primer cliente no espere.
      setPdfState("Preparando el PDF…");
      try {
        const res = await fetch(`/api/brochures/${meta.slug}/pdf`, { redirect: "manual" });
        setPdfState(res.type === "opaqueredirect" || res.ok ? "PDF listo." : "El PDF se generará cuando alguien lo descargue.");
        router.refresh();
      } catch {
        setPdfState("El PDF se generará cuando alguien lo descargue.");
      }
    });
  }

  function onStartChanges() {
    startPublish(async () => {
      const result = await startChanges(meta.id);
      setStatus({ ok: result.ok, message: result.message });
      setPdfState(null);
    });
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/b/${meta.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function onDelete() {
    startDelete(async () => {
      const result = await deleteBrochure(meta.id);
      if (result.ok) router.push("/brochures");
      else {
        setConfirmDelete(false);
        setStatus(result);
      }
    });
  }

  function openBig() {
    setBigOpen(true);
    requestAnimationFrame(() => dialog.current?.showModal());
  }

  const featuredCount = s.items.filter((i) => i.featured).length;
  const incompleteSelected = s.items.some((i) => { const f = fichaMap.get(i.fichaId); return !f || !isComplete(f); });
  const publishBlocker = s.items.length === 0 ? "Elige al menos un modelo para publicar." : incompleteSelected ? "Hay fichas incompletas: complétalas o quítalas para publicar." : unsaved ? "Guarda el borrador antes de publicar." : null;
  const combo = comboOf(s.titleFont, s.textFont);
  const [customFonts, setCustomFonts] = useState(combo === null);
  const smallForTemplate = s.items.flatMap((i) => {
    const f = fichaMap.get(i.fichaId);
    const size = sizeOf(f?.photos.ambiente);
    return f && size && !isLargeEnough(size, ambientMinimum(s.template, size), f.framing.zoom) ? [f.name] : [];
  });
  function chooseTemplate(t: TemplateKey) {
    const suggested = COMBOS[TEMPLATES[t].combo];
    update({ template: t, titleFont: suggested.title, textFont: suggested.text });
    setCustomFonts(false);
  }
  type Choice = { id: string; label: string; src: string; small?: boolean };
  const modelChoices: Choice[] = [
    ...s.items.flatMap((i) => {
      const f = fichaMap.get(i.fichaId);
      return f?.photos.ambiente ? [{ id: f.photos.ambiente.id, label: `foto de ${f.name}`, src: f.photos.ambiente.screenUrl }] : [];
    }),
    ...ownPhotos.map((p, n) => ({ id: p.id, label: `foto propia ${n + 1}`, src: p.screenUrl })),
  ];
  // Biblioteca: primero las que alcanzan para esta página en esta plantilla.
  const libraryChoices: Choice[] = library
    .map((p) => { const size = sizeOf(p); return { p, small: !size || !isLargeEnough(size, slotMin) }; })
    .sort((a, b) => Number(a.small) - Number(b.small))
    .map(({ p, small }) => ({ id: p.id, label: `foto ${p.title ? `«${p.title}»` : "sin nombre"} de la biblioteca${small ? " (pequeña para esta página)" : ""}`, src: p.screenUrl, small }));
  const renderChoice = (c: Choice) => (
    <button key={c.id} type="button" className={`choice${c.small ? " small-photo" : ""}`} aria-pressed={current?.assetId === c.id} onClick={() => chooseSlot(c.id)} aria-label={`Usar la ${c.label}`} title={`Usar la ${c.label}`}>
      <img src={c.src} alt="" />
    </button>
  );

  return (
    <div className="editor builder">
      <div className="editor-main">
        {locked && (
          <p className="notice-box">
            Este brochure está publicado. Para editarlo, pulsa Hacer cambios: el link seguirá mostrando lo publicado hasta que publiques de nuevo.
          </p>
        )}

        <section className="card" aria-labelledby="b-modelos">
          <h2 id="b-modelos">Elige los modelos</h2>
          <p className="help">
            Solo puedes incluir fichas completas.
            {meta.kind === "mensual" ? ` Se muestran las fichas de ${CATEGORY_LABELS[meta.category as Category]?.toLowerCase() ?? meta.category}.` : " Puedes elegir modelos de cualquier tipo."}
          </p>
          {meta.kind === "demanda" && (
            <div className="filter" role="group" aria-label="Filtrar por tipo de luminaria">
              {[null, ...CATEGORIES].map((c) => (
                <button key={c ?? "todas"} type="button" aria-pressed={filter === c} onClick={() => setFilter(c)}>
                  {c ? CATEGORY_LABELS[c] : "Todas"}
                </button>
              ))}
            </div>
          )}
          {pool.length === 0 ? (
            <p className="muted small">
              Todavía no hay fichas de este tipo. <Link href="/fichas/nueva">Crear ficha</Link>
            </p>
          ) : (
            <ul className="pool">
              {pool.map((f) => {
                const ok = isComplete(f);
                const missing = missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null });
                return (
                  <li key={f.id} className={`pool-row${ok ? "" : " off"}`}>
                    <input type="checkbox" id={`pick-${f.id}`} checked={selected.has(f.id)} disabled={!ok || locked} onChange={() => toggle(f.id)} />
                    <div className="list-thumb small">{f.photos.ambiente && <img src={f.photos.ambiente.screenUrl} alt="" />}</div>
                    <label htmlFor={`pick-${f.id}`} className="list-main">
                      <strong>
                        {f.name}
                        {f.variant && <span className="muted"> {f.variant}</span>}
                      </strong>
                      <span className="small muted">
                        {f.brand} · {CATEGORY_LABELS[f.category]}
                      </span>
                    </label>
                    {!ok && (
                      <span className="row">
                        <span className="chip warn">Falta {missing.join(" y ")}</span>
                        <Link href={`/fichas/${f.id}`} className="small">
                          Completar ficha
                        </Link>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="b-orden">
          <div className="row between">
            <h2 id="b-orden">Orden y páginas</h2>
            <span className="small muted">
              {s.items.length} {s.items.length === 1 ? "modelo" : "modelos"} · {pages.length} páginas
            </span>
          </div>
          {s.items.length === 0 ? (
            <p className="muted small">Todavía no eliges ningún modelo.</p>
          ) : (
            <ol className="order">
              {s.items.map((item, i) => {
                const f = fichaMap.get(item.fichaId);
                if (!f) return null;
                const tooSmallForFull = item.featured && sizeOf(f.photos.ambiente) && !isLargeEnough(sizeOf(f.photos.ambiente)!, MIN_SIZE.paginaCompleta, f.framing.zoom);
                return (
                  <li key={item.fichaId} className="order-row">
                    <span className="order-num" aria-label={`Página ${pageOf.get(item.fichaId)}`}>
                      {pageOf.get(item.fichaId)}
                    </span>
                    <div className="list-main">
                      <strong>{f.name}</strong>
                      <span className="row">
                        <label className="chk small">
                          <input type="checkbox" checked={item.comingSoon} disabled={locked} onChange={(e) => setItem(item.fichaId, { comingSoon: e.target.checked })} /> Llega pronto
                        </label>
                        <label className="chk small">
                          <input type="checkbox" checked={item.featured} disabled={locked} onChange={(e) => setItem(item.fichaId, { featured: e.target.checked })} /> Destacar
                        </label>
                      </span>
                      {!isComplete(f) && (
                        <span className="row">
                          <span className="chip warn">Falta {missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null }).join(" y ")}</span>
                          <Link href={`/fichas/${f.id}`} className="small">
                            Completar ficha
                          </Link>
                        </span>
                      )}
                      {tooSmallForFull && (
                        <span className="help warn">
                          Su foto mide {formatSize(sizeOf(f.photos.ambiente)!)}. A página completa se verá borrosa (mínimo {formatSize(MIN_SIZE.paginaCompleta)}).
                        </span>
                      )}
                    </div>
                    <span className="row order-actions">
                      <button type="button" className="icon-btn" disabled={i === 0 || locked} onClick={() => move(i, -1)} aria-label={`Subir ${f.name}`}>
                        ↑
                      </button>
                      <button type="button" className="icon-btn" disabled={i === s.items.length - 1 || locked} onClick={() => move(i, 1)} aria-label={`Bajar ${f.name}`}>
                        ↓
                      </button>
                      <button type="button" className="btn ghost small-btn" disabled={locked} onClick={() => toggle(item.fichaId)}>
                        Quitar
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="help">
            El índice y la numeración se arman solos. Un modelo destacado abre con su foto a página completa y corre la numeración.
            {featuredCount > 0 && ` ${featuredCount} ${featuredCount === 1 ? "destacado" : "destacados"}.`}
          </p>
        </section>

        <section className="card form" aria-labelledby="b-diseno">
          <h2 id="b-diseno">Diseño</h2>

          <fieldset className="field" disabled={locked}>
            <legend>Plantilla</legend>
            <div className="templates">
              {(Object.keys(TEMPLATES) as TemplateKey[]).map((t) => {
                const preview = { ...brochure, template: t };
                return (
                  <button key={t} type="button" className="template-btn" aria-pressed={s.template === t} onClick={() => chooseTemplate(t)}>
                    <span className="template-mini" aria-hidden>
                      <BrochureFrame b={preview}>
                        <PageView page={pages[0]} b={preview} mode="screen" />
                      </BrochureFrame>
                    </span>
                    <span>{TEMPLATES[t].name}</span>
                  </button>
                );
              })}
            </div>
            <span className="help">{TEMPLATES[s.template as TemplateKey]?.help} Cada plantilla trae una tipografía sugerida, que puedes cambiar abajo.</span>
            {smallForTemplate.length > 0 && (
              <div className="notice-box small" role="status">
                <strong>
                  {smallForTemplate.length === 1 ? "Una foto es pequeña" : `${smallForTemplate.length} fotos son pequeñas`} para la plantilla {TEMPLATES[s.template as TemplateKey]?.name}.
                </strong>{" "}
                {smallForTemplate.join(", ")}. Se {smallForTemplate.length === 1 ? "verá borrosa" : "verán borrosas"}: cambia la foto en la ficha o elige otra plantilla.
              </div>
            )}
          </fieldset>

          <fieldset className="field" disabled={locked}>
            <legend>Color del mes</legend>
            <div className="swatches">
              {(Object.keys(ACCENTS) as AccentKey[]).map((a) => (
                <button key={a} type="button" className="swatch" aria-pressed={s.accent === a} aria-label={ACCENTS[a].name} title={ACCENTS[a].name} style={{ background: ACCENTS[a].color }} onClick={() => update({ accent: a })} />
              ))}
            </div>
            <span className="help">
              {ACCENTS[s.accent as AccentKey]?.name}.{" "}
              {s.template === "color" ? "Es el color de los bloques de cada página." : s.template === "nocturna" ? "Se usa en las líneas y en el pie de página." : "Se usa en el pie de página y en los detalles."}
            </span>
          </fieldset>

          <div className="field">
            <label htmlFor="b-combo">Tipografía</label>
            <select
              id="b-combo"
              value={customFonts ? "custom" : (combo ?? "custom")}
              disabled={locked}
              onChange={(e) => {
                if (e.target.value === "custom") return setCustomFonts(true);
                const c = COMBOS[e.target.value as ComboKey];
                setCustomFonts(false);
                update({ titleFont: c.title, textFont: c.text });
              }}
            >
              {(Object.keys(COMBOS) as ComboKey[]).map((k) => (
                <option key={k} value={k}>
                  {COMBOS[k].name}: {COMBOS[k].title} + {COMBOS[k].text}
                </option>
              ))}
              <option value="custom">Personalizada</option>
            </select>
            <span className="help">Se aplica a todas las páginas de este brochure.</span>
          </div>
          {customFonts && (
            <div className="two-fields">
              <div className="field">
                <label htmlFor="b-ft">Tipografía de títulos</label>
                <select id="b-ft" value={s.titleFont} disabled={locked} onChange={(e) => update({ titleFont: e.target.value })}>
                  {Object.keys(TITLE_FONTS).map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="b-fx">Tipografía de textos</label>
                <select id="b-fx" value={s.textFont} disabled={locked} onChange={(e) => update({ textFont: e.target.value })}>
                  {Object.keys(TEXT_FONTS).map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <fieldset className="field" disabled={locked}>
            <legend>Fotos de las páginas</legend>
            <div className="filter" role="group" aria-label="Página a la que le eliges foto">
              {SLOTS.map((k) => (
                <button key={k} type="button" aria-pressed={slot === k} onClick={() => setSlot(k)}>
                  {SLOT_LABELS[k]}
                </button>
              ))}
            </div>
            <span className="choices-label">Fotos de los modelos</span>
            <div className="choices" role="group" aria-label={`Fotos de los modelos para ${SLOT_LABELS[slot].toLowerCase()}`}>
              <button type="button" className="choice auto" aria-pressed={!current} onClick={() => chooseSlot(null)}>
                {slot === "back" ? "Igual a la portada" : "Automática"}
              </button>
              {modelChoices.map(renderChoice)}
            </div>
            <span className="choices-label">
              Biblioteca <Link href="/biblioteca" className="muted">Abrir biblioteca</Link>
            </span>
            {libraryChoices.length ? (
              <div className="choices" role="group" aria-label={`Fotos de la biblioteca para ${SLOT_LABELS[slot].toLowerCase()}`}>
                {libraryChoices.map(renderChoice)}
              </div>
            ) : (
              <span className="help">La biblioteca está vacía. Las fotos que subas aquí quedan guardadas para otros brochures.</span>
            )}
            <div className="row">
              <input ref={fileInput} type="file" accept={ALLOWED_IMAGE_TYPES.join(",")} hidden onChange={(e) => onSlotFile(e.target.files?.[0])} aria-label="Subir otra foto" />
              <button type="button" className="btn ghost" onClick={() => fileInput.current?.click()}>
                Subir otra foto
              </button>
              {upload && (
                <span className="small" role="status" aria-live="polite">
                  {upload}
                </span>
              )}
            </div>
            <span className="help">
              {!current
                ? slot === "back"
                  ? "Repite la foto de la portada. Elige otra para que la contraportada tenga la suya."
                  : `Automática: la foto del ${slot === "cover" ? "primer" : slot === "intro" ? "segundo" : "tercer"} modelo con foto. Elige una foto para ajustar su encuadre solo en esta página.`
                : currentFicha
                  ? `Usas la foto de ${currentFicha.name}.`
                  : currentLibrary
                    ? `Usas la foto ${currentLibrary.title ? `«${currentLibrary.title}»` : "sin nombre"} de la biblioteca.`
                    : "Usas una foto propia."}{" "}
              {SLOT_HELP[slot]}
            </span>
            {shownSize && !isLargeEnough(shownSize, slotMin, current?.framing.zoom ?? 1) && (
              <div className="notice-box small" role="status">
                <strong>La foto es pequeña para esta página.</strong> Mide {formatSize(shownSize)}; se recomienda al menos {formatSize(slotMin)}.
              </div>
            )}
            {current && (
              <div className="framing-inline">
                <label htmlFor="sx">Mover a los lados</label>
                <input id="sx" type="range" min={0} max={100} step={1} value={current.framing.x} onChange={(e) => setFraming({ ...current.framing, x: Number(e.target.value) })} />
                <label htmlFor="sy">Mover arriba o abajo</label>
                <input id="sy" type="range" min={0} max={100} step={1} value={current.framing.y} onChange={(e) => setFraming({ ...current.framing, y: Number(e.target.value) })} />
                <label htmlFor="sz">Acercar</label>
                <input id="sz" type="range" min={1} max={2.5} step={0.05} value={current.framing.zoom} onChange={(e) => setFraming({ ...current.framing, zoom: Number(e.target.value) })} />
                <div className="row">
                  <button type="button" className="btn ghost" onClick={() => setFraming(CENTER)}>
                    Centrar foto
                  </button>
                </div>
                <span className="help">Este encuadre es solo para esta página.</span>
              </div>
            )}
          </fieldset>

          <div className="field">
            <label htmlFor="b-corte">Fecha de corte del stock</label>
            <input id="b-corte" type="date" value={s.stockCutoff} disabled={locked} onChange={(e) => update({ stockCutoff: e.target.value })} aria-describedby="b-corte-help" />
            <span className="help" id="b-corte-help">
              {s.stockCutoff ? `En la introducción dice: "Stock al ${cutoffLabel(s.stockCutoff)}."` : "Sin fecha, la introducción no muestra la fecha de corte."}
            </span>
          </div>

          <fieldset className="field" disabled={locked}>
            <legend>Elementos de revista</legend>
            <label className="chk">
              <input type="checkbox" checked={s.showKicker} onChange={(e) => update({ showKicker: e.target.checked })} /> Antetítulo con la marca y el tipo
            </label>
            <label className="chk">
              <input type="checkbox" checked={s.showDesigner} onChange={(e) => update({ showDesigner: e.target.checked })} /> Crédito del diseñador
            </label>
            <label className="chk">
              <input type="checkbox" checked={s.quoteEnabled} onChange={(e) => update({ quoteEnabled: e.target.checked })} /> Página de cita antes de la contraportada
            </label>
          </fieldset>
          {s.quoteEnabled && (
            <>
              <div className="field">
                <label htmlFor="b-cita">Cita</label>
                <textarea id="b-cita" rows={3} value={s.quoteText} disabled={locked} onChange={(e) => update({ quoteText: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="b-autor">Autor de la cita (opcional)</label>
                <input id="b-autor" value={s.quoteAuthor} disabled={locked} onChange={(e) => update({ quoteAuthor: e.target.value })} />
              </div>
            </>
          )}
        </section>

        {versions.length > 0 && (
          <section className="card" aria-labelledby="b-historial">
            <h2 id="b-historial">Versiones publicadas</h2>
            <ul className="versions">
              {versions.map((v, i) => (
                <li key={v.id}>
                  <span>
                    <strong>Versión {v.version}</strong> · {dateFormat.format(new Date(v.publishedAt))}
                    {i === 0 && <span className="chip ok">En el link</span>}
                  </span>
                  {v.pdfUrl ? (
                    <a href={v.pdfUrl} className="small">
                      PDF
                    </a>
                  ) : (
i === 0 ? (
                    <a href={`/api/brochures/${meta.slug}/pdf`} className="small">
                      Generar PDF
                    </a>
                  ) : (
                    <span className="small muted">Sin PDF</span>
                  )
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {!locked && !latest && (
          <section className="card danger-zone" aria-labelledby="b-borrar">
            <h2 id="b-borrar">Borrar borrador</h2>
            {confirmDelete ? (
              <div className="row">
                <span className="small">¿Borrar {title}? No se puede deshacer. Las fichas no se borran.</span>
                <button type="button" className="btn danger" disabled={deleting} onClick={onDelete}>
                  {deleting ? "Borrando…" : "Sí, borrar"}
                </button>
                <button type="button" className="btn ghost" disabled={deleting} onClick={() => setConfirmDelete(false)}>
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="row">
                <span className="small muted">Borra el borrador y su link. Las fichas no se borran.</span>
                <button type="button" className="btn ghost" onClick={() => setConfirmDelete(true)}>
                  Borrar borrador
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      <aside className="editor-side" aria-labelledby="b-vista">
        <div className="card save-card">
          {locked && latest ? (
            <>
              <span className="small">
                <span className="chip ok">Publicado</span> Versión {latest.version} · {dateFormat.format(new Date(latest.publishedAt))}
              </span>
              <div className="row">
                <button type="button" className="btn" onClick={copyLink}>
                  {copied ? "Link copiado" : "Copiar link"}
                </button>
                <a className="btn ghost" href={`/b/${meta.slug}`} target="_blank" rel="noreferrer">
                  Abrir link
                </a>
                <a className="btn ghost" href={`/api/brochures/${meta.slug}/pdf`}>
                  Descargar PDF
                </a>
              </div>
              <div className="row">
                <button type="button" className="btn ghost" disabled={publishing} onClick={onStartChanges}>
                  {publishing ? "Abriendo…" : "Hacer cambios"}
                </button>
                <span className="help">El link sigue mostrando esta versión mientras haces cambios.</span>
              </div>
            </>
          ) : (
            <>
              <div className="row">
                <button type="button" className="btn" disabled={saving || !unsaved || locked} onClick={onSave}>
                  {saving ? "Guardando…" : "Guardar borrador"}
                </button>
                {unsaved && !saving && <span className="chip warn">Cambios sin guardar</span>}
              </div>
              {confirmPublish ? (
                <div className="confirm-box">
                  <span className="small">{latest ? `¿Publicar? El link dejará de mostrar la versión ${latest.version} y mostrará esta.` : "¿Publicar? Quien tenga el link verá este brochure."}</span>
                  <div className="row">
                    <button type="button" className="btn" disabled={publishing} onClick={onPublish}>
                      {publishing ? "Publicando…" : "Sí, publicar"}
                    </button>
                    <button type="button" className="btn ghost" disabled={publishing} onClick={() => setConfirmPublish(false)}>
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="row">
                  <button type="button" className="btn ghost" disabled={!!publishBlocker || saving} onClick={() => setConfirmPublish(true)}>
                    Publicar
                  </button>
                  {publishBlocker && <span className="help">{publishBlocker}</span>}
                </div>
              )}
              {latest && <span className="help">El link muestra la versión {latest.version} ({dateFormat.format(new Date(latest.publishedAt))}) hasta que publiques de nuevo.</span>}
            </>
          )}
          <span role="status" aria-live="polite" className={`small ${status ? (status.ok ? "ok-text" : "error-text") : ""}`}>
            {status?.message} {pdfState}
          </span>
        </div>

        <div className="row between">
          <h2 id="b-vista">Vista previa</h2>
          <button type="button" className="btn ghost" onClick={openBig} disabled={s.items.length === 0}>
            Ver en grande
          </button>
        </div>
        {s.items.length === 0 ? (
          <p className="muted small">Elige modelos para ver las páginas.</p>
        ) : (
          <div className="mini-pages" onClick={openBig}>
            <BrochurePages b={brochure} mode="screen" />
          </div>
        )}
        <p className="help">
          Lo guardado se ve en <Link href={`/print/${meta.slug}`}>la vista de impresión</Link>.{" "}
          {latest ? <>El <Link href={`/b/${meta.slug}`}>link para clientes</Link> muestra solo lo publicado.</> : "El link para clientes se activa al publicar."}
        </p>
      </aside>

      <dialog ref={dialog} className="page-dialog pages" aria-label={`Páginas de ${title}`} onClose={() => setBigOpen(false)} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        {bigOpen && (
          <div className="page-dialog-scroll">
            <BrochurePages b={brochure} mode="screen" anchorPrefix="g-" />
          </div>
        )}
        <button type="button" className="btn" onClick={() => dialog.current?.close()} autoFocus>
          Cerrar
        </button>
      </dialog>
    </div>
  );
}

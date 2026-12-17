"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";
import type { VersionSummary } from "@/features/brochure/data";
import { buildPages, periodLabel, withMonth } from "@/features/brochure/pages";
import { brochureName, defaultTexts, textsOf } from "@/features/brochure/texts";
import type { BrochureData, BrochureSettings } from "@/features/brochure/types";
import type { AssetView, FichaView } from "@/features/fichas/data";
import { Reader } from "@/features/kiosco/reader";
import { BackupNotice } from "@/components/save-bar";
import { CATEGORIES } from "@/lib/db/schema";
import { useLeaveGuard } from "@/lib/leave-guard";
import { deleteBrochure, discardChanges, publishBrochure, retireBrochure, startChanges } from "./actions";
import { reviewBrochure, type StepKey } from "./armado/checks";
import { Preview, pageIndex, type Focus } from "./armado/preview";
import { StepDesign } from "./armado/step-design";
import { StepModels } from "./armado/step-models";
import { StepPhotos } from "./armado/step-photos";
import { ConfirmAction, Review, Versions, when } from "./armado/step-publish";
import { useDraft } from "./armado/use-draft";
import type { LibraryChoice } from "./data";
import { DuplicateButton } from "./duplicate-button";
import { InfoForm } from "./info-form";
import { SLOTS, SLOT_LABELS, assemble, optionName, OPTION_STATE, type BrochureMeta, type BrochureOption, type BuilderState, type PageTab } from "./model";

/** `short` es el nombre en el celular. */
const STEPS: { key: StepKey; label: string; short: string }[] = [
  { key: "modelos", label: "Modelos", short: "Modelos" },
  { key: "diseno", label: "Diseño", short: "Diseño" },
  { key: "fotos", label: "Fotos y textos", short: "Fotos" },
  { key: "publicar", label: "Revisar y publicar", short: "Publicar" },
];

const timeFormat = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit" });

type Notice = { ok: boolean; text: string; undo?: BuilderState };

type Props = {
  meta: BrochureMeta;
  initial: BuilderState;
  settings: BrochureSettings;
  fichas: FichaView[];
  ownPhotos: AssetView[];
  library: LibraryChoice[];
  /** Versiones publicadas, de la más reciente a la más antigua. */
  versions: VersionSummary[];
  /** Última versión publicada, tal como la ven los clientes. */
  published: BrochureData | null;
  /** Todas las opciones de este mes, incluida esta. */
  options: BrochureOption[];
};

/**
 * Armado de un brochure en cuatro pasos, con las páginas siempre al lado. Se guarda solo.
 * Publicado, muestra lo que ven los clientes y las acciones sobre el link; para editar se pulsa Hacer cambios.
 */
export function BrochureBuilder({ meta, initial, settings, fichas, ownPhotos, library: savedLibrary, versions, published, options }: Props) {
  const router = useRouter();
  const locked = meta.status === "publicado";
  const live = meta.retired ? null : (versions[0] ?? null);
  const { state: s, setState, flush, save, revert, changed, savedAt, status, backup, replaceOnNextLoad } = useDraft({ id: meta.id, initial, updatedAt: meta.updatedAt, enabled: !locked });
  const [step, setStep] = useState<StepKey>("modelos");
  const [tab, setTab] = useState<PageTab>("cover");
  const [uploaded, setUploaded] = useState<LibraryChoice[]>([]);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editingInfo, setEditingInfo] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const [busy, start] = useTransition();
  const [pdf, setPdf] = useState<"preparando" | "listo" | "error" | null>(null);
  const [copied, setCopied] = useState(false);

  useLeaveGuard(
    changed
      ? {
          kind: "cambios",
          title: "¿Guardar los cambios del brochure?",
          text: live ? `Quedan en el borrador. El link sigue mostrando la versión ${live.version} hasta que publiques de nuevo.` : "Queda como borrador y lo sigues cuando quieras. Los clientes no lo ven hasta que lo publiques.",
          save,
          discard: revert,
        }
      : null,
  );
  const [confirming, setConfirming] = useState(false);
  /** El botón Guardar: confirma lo que el respaldo automático ya fue guardando. */
  async function onSave() {
    setConfirming(true);
    const problem = await save();
    setConfirming(false);
    if (problem) return;
    setNotice({ ok: true, text: live ? `Borrador guardado. El link sigue mostrando la versión ${live.version} hasta que publiques.` : "Borrador guardado. Los clientes no lo ven hasta que lo publiques." });
  }

  const library = useMemo(() => [...uploaded.filter((u) => !savedLibrary.some((p) => p.id === u.id)), ...savedLibrary], [uploaded, savedLibrary]);
  const fichaMap = useMemo(() => new Map(fichas.map((f) => [f.id, f])), [fichas]);
  const slotImages = useMemo(() => {
    const map = new Map<string, AssetView>();
    for (const f of fichas) if (f.photos.ambiente) map.set(f.photos.ambiente.id, f.photos.ambiente);
    for (const p of [...ownPhotos, ...library]) map.set(p.id, p);
    return map;
  }, [fichas, ownPhotos, library]);

  // Publicado: se muestra la versión congelada, que es la que ven los clientes (las fichas pudieron cambiar después).
  const brochure = locked && published ? published : assemble(meta, settings, fichaMap, slotImages, s);
  const pages = buildPages(brochure);
  // La primera página de cada modelo: la de la foto completa, si está destacado.
  const pageOf = new Map<string, number>();
  for (const p of pages) if ((p.type === "model" || p.type === "featured") && !pageOf.has(p.model.fichaId)) pageOf.set(p.model.fichaId, p.number);
  const named = options.map((o, i) => ({ ...o, name: optionName(o, i) }));
  const others = named.filter((o) => o.id !== meta.id);
  const spare = others.filter((o) => o.state === "borrador");
  const defaults = defaultTexts(meta, settings);
  const checks = reviewBrochure(s, pages, fichas, textsOf(brochure), others.filter((o) => o.state === "publicado"));
  const blocked = checks.some((c) => c.level === "falta");
  const title = brochureName(brochure);
  const stepIndex = STEPS.findIndex((x) => x.key === step);

  const show = useCallback((target: Focus["target"]) => setFocus((f) => ({ target, n: (f?.n ?? 0) + 1 })), []);
  const update = useCallback(
    (patch: Partial<BuilderState>) => {
      setState((prev) => ({ ...prev, ...patch }));
      setNotice(null);
    },
    [setState],
  );
  const moveItem = useCallback(
    (id: string, to: number) =>
      setState((prev) => {
        const items = [...prev.items];
        const from = items.findIndex((i) => i.fichaId === id);
        if (from < 0 || from === to) return prev;
        const [item] = items.splice(from, 1);
        items.splice(to, 0, item);
        return { ...prev, items };
      }),
    [setState],
  );

  function goTo(next: StepKey, nextTab?: PageTab) {
    setStep(next);
    setNotice(null);
    if (nextTab) setTab(nextTab);
    show(next === "fotos" ? (nextTab ?? tab) : "cover");
    window.scrollTo({ top: 0 });
  }

  function addModels(ids: string[]) {
    update({ items: [...s.items, ...ids.map((fichaId) => ({ fichaId, featured: false, comingSoon: false, layout: null }))] });
    show(`modelo:${ids[ids.length - 1]}`);
  }

  /** Junta los modelos por tipo, en el orden de siempre, sin cambiar el orden dentro de cada uno. */
  function sortByType() {
    const rank = (id: string) => CATEGORIES.indexOf(fichaMap.get(id)?.category ?? "apliques");
    update({ items: [...s.items].sort((a, b) => rank(a.fichaId) - rank(b.fichaId)) });
  }

  /** Al quitar un modelo, las páginas que usaban su foto vuelven a la automática, y se dice. */
  function removeModel(id: string) {
    const ficha = fichaMap.get(id);
    const photo = ficha?.photos.ambiente?.id;
    const used = SLOTS.filter((k) => photo && s[k]?.assetId === photo);
    const next: BuilderState = { ...s, items: s.items.filter((i) => i.fichaId !== id) };
    for (const k of used) next[k] = null;
    setState(next);
    const where = used.map((k) => SLOT_LABELS[k].toLowerCase()).join(" y ");
    setNotice({ ok: true, text: `Quitaste ${ficha?.name ?? "el modelo"}.${used.length ? ` Su foto estaba en ${where} y también se quitó de ahí.` : ""}`, undo: s });
  }

  async function makePdf() {
    setPdf("preparando");
    try {
      const res = await fetch(`/api/brochures/${meta.slug}/pdf`, { redirect: "manual" });
      setPdf(res.type === "opaqueredirect" || res.ok ? "listo" : "error");
      router.refresh();
    } catch {
      setPdf("error");
    }
  }

  function publish() {
    start(async () => {
      const problem = await save();
      if (problem) return setNotice({ ok: false, text: `No se publicó, porque no pudimos guardar tus últimos cambios. ${problem}` });
      const result = await publishBrochure(meta.id);
      setNotice({ ok: result.ok, text: result.message });
      // El PDF de la versión se genera ahora, para que el primer cliente no espere.
      if (result.ok) void makePdf();
    });
  }

  function run(action: () => Promise<{ ok: boolean; message: string }>, after?: () => void) {
    start(async () => {
      const result = await action();
      setNotice({ ok: result.ok, text: result.message });
      if (result.ok) after?.();
    });
  }

  function discard() {
    start(async () => {
      await flush();
      replaceOnNextLoad(true);
      const result = await discardChanges(meta.id);
      if (!result.ok) replaceOnNextLoad(false);
      setNotice({ ok: result.ok, text: result.message });
      setPdf(null);
    });
  }

  function remove() {
    start(async () => {
      const result = await deleteBrochure(meta.id);
      if (result.ok) router.push("/brochures");
      else setNotice({ ok: false, text: result.message });
    });
  }

  /** Ya se publicó la elegida: borra los borradores que quedaron del mismo mes. */
  function removeSpare() {
    start(async () => {
      for (const o of spare) {
        const result = await deleteBrochure(o.id);
        if (!result.ok) return setNotice({ ok: false, text: `${o.name}: ${result.message}` });
      }
      setNotice({ ok: true, text: spare.length === 1 ? `${spare[0].name} se borró.` : "Las otras opciones se borraron." });
    });
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/b/${meta.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const retire = (
    <ConfirmAction
      key="retirar"
      label="Retirar brochure"
      question="¿Retirar? El link dirá que el brochure no está disponible y el PDF no se podrá descargar. Quien ya lo descargó lo conserva. Puedes publicarlo otra vez cuando quieras."
      yes="Sí, retirar"
      busyLabel="Retirando…"
      busy={busy}
      danger
      onConfirm={() => run(() => retireBrochure(meta.id), () => setStep("publicar"))}
    />
  );

  return (
    <div className={`builder${locked ? " locked" : ""}`}>
      <div className="builder-head">
        <div className="lead">
          <Link href="/brochures" className="back">
            ← Brochures
          </Link>
          <h1>{title}</h1>
          {others.length > 0 && (
            <nav className="options" aria-label={withMonth("Opciones", meta.period)}>
              {named.map((o) => (
                <Link key={o.id} href={`/brochures/${o.id}`} aria-current={o.id === meta.id ? "page" : undefined}>
                  <strong>{o.name}</strong>
                  <span>
                    {OPTION_STATE[o.state]} · {o.models} {o.models === 1 ? "modelo" : "modelos"}
                  </span>
                </Link>
              ))}
            </nav>
          )}
          <div className="row">
            <span className={`chip ${locked ? "ok" : ""}`}>{locked ? "Publicado" : meta.retired ? "Retirado" : "Borrador"}</span>
            {meta.clientName && <span className="small muted">Cliente: {meta.clientName}</span>}
            {!locked && live && <span className="chip warn">Cambios sin publicar · el link muestra la versión {live.version}</span>}
            {!locked && !editingInfo && (
              <button type="button" className="text-btn" onClick={() => setEditingInfo(true)}>
                {meta.kind === "demanda" ? "Editar cliente, mes o nombre" : "Editar tipos, mes o nombre"}
              </button>
            )}
          </div>
        </div>
        <div className="row builder-head-actions">
          <DuplicateButton meta={meta} before={locked ? undefined : save} />
          {!locked && live && (
            <ConfirmAction
              key="descartar"
              label="Descartar cambios"
              question={`¿Descartar? El brochure vuelve a quedar como la versión ${live.version}, la que ven los clientes. Lo que cambiaste después se pierde.`}
              yes="Sí, descartar"
              busyLabel="Descartando…"
              busy={busy}
              danger
              onConfirm={discard}
            />
          )}
        </div>
      </div>

      {editingInfo && !locked && (
        <InfoForm
          meta={meta}
          shared={versions.length > 0}
          before={flush}
          onCancel={() => setEditingInfo(false)}
          onDone={(text) => {
            setEditingInfo(false);
            setNotice({ ok: true, text });
            show("cover");
          }}
        />
      )}

      {!locked && (
        <div className="builder-bar">
          <nav className="steps" aria-label="Pasos para armar el brochure">
            {STEPS.map((x, i) => (
              <button key={x.key} type="button" aria-current={step === x.key ? "step" : undefined} aria-label={`Paso ${i + 1}: ${x.label}`} onClick={() => goTo(x.key)}>
                <span className="step-n" aria-hidden>
                  {i + 1}
                </span>
                <span className="step-label">
                  <span className="wide-only">{x.label}</span>
                  <span className="narrow-only">{x.short}</span>
                </span>
                {x.key === "modelos" && s.items.length > 0 && <span className="step-count">{s.items.length}</span>}
              </button>
            ))}
          </nav>
          <span className={`save-state ${status.phase}`} role="status" aria-live="polite">
            {status.phase !== "error" &&
              (confirming ? (
                "Guardando…"
              ) : changed ? (
                <span className="chip warn" title="Cada cambio se respalda solo, por si se cierra la pestaña. Guardar lo confirma.">
                  Cambios sin guardar
                </span>
              ) : savedAt ? (
                `Guardado a las ${timeFormat.format(savedAt)}`
              ) : (
                "Todo guardado"
              ))}
            {status.phase === "error" && (
              <>
                {status.message}{" "}
                <button type="button" className="text-btn" onClick={() => (status.conflict ? window.location.reload() : void flush())}>
                  {status.conflict ? "Recargar" : "Reintentar"}
                </button>
              </>
            )}
          </span>
          <button type="button" className="btn save-btn" disabled={confirming || !changed} onClick={onSave}>
            Guardar<span className="wide-only"> borrador</span>
          </button>
        </div>
      )}
      {!locked && (
        <BackupNotice
          found={backup.found}
          onRecover={(value) => {
            setState({ ...initial, ...value });
            backup.clear();
            setNotice({ ok: true, text: "Recuperamos tus cambios. Revísalos y guárdalos." });
          }}
          onDismiss={backup.clear}
        />
      )}

      {notice && (
        <p className={`builder-notice ${notice.ok ? "ok" : "bad"}`} role="status">
          {notice.text}{" "}
          {notice.undo && (
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                if (notice.undo) setState(notice.undo);
                setNotice(null);
              }}
            >
              Deshacer
            </button>
          )}
        </p>
      )}

      <div className="editor">
        <div className="editor-main">
          {locked && live && (
            <>
              <section className="card" aria-labelledby="b-publicado">
                <h2 id="b-publicado">Los clientes ya pueden verlo</h2>
                <p className="muted small">
                  Versión {live.version}, publicada el {when(live.publishedAt)}
                </p>
                <div className="row">
                  <button type="button" className="btn" onClick={copyLink}>
                    {copied ? "Link copiado" : "Copiar link"}
                  </button>
                  <a className="btn ghost" href={`/b/${meta.slug}`} target="_blank" rel="noreferrer">
                    Abrir link
                  </a>
                  {live.pdfUrl || pdf === "listo" ? (
                    <a className="btn ghost" href={`/api/brochures/${meta.slug}/pdf`}>
                      Descargar PDF
                    </a>
                  ) : (
                    <button type="button" className="btn ghost" disabled={pdf === "preparando"} onClick={makePdf}>
                      {pdf === "preparando" ? "Preparando el PDF…" : "Generar PDF"}
                    </button>
                  )}
                </div>
                {pdf === "error" && (
                  <p className="error-text small" role="status">
                    El link ya funciona, pero no pudimos preparar el PDF. Los clientes no podrán descargarlo hasta que lo generes: pulsa Generar PDF.
                  </p>
                )}
              </section>
              <section className="card" aria-labelledby="b-cambios">
                <h2 id="b-cambios">¿Quieres cambiar algo?</h2>
                <p className="muted small">El link sigue mostrando la versión {live.version} mientras editas. Si te arrepientes, puedes descartar los cambios.</p>
                <div className="row">
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => startChanges(meta.id),
                        () => {
                          setPdf(null);
                          setStep("modelos");
                        },
                      )
                    }
                  >
                    {busy ? "Abriendo…" : "Hacer cambios"}
                  </button>
                  {retire}
                </div>
              </section>
              {spare.length > 0 && (
                <section className="card" aria-labelledby="b-otras">
                  <h2 id="b-otras">Otras opciones</h2>
                  <p className="muted small">
                    {spare.length === 1 ? "Queda un borrador que no publicaste" : `Quedan ${spare.length} borradores que no publicaste`}: {spare.map((o) => o.name).join(", ")}. Puedes conservarlos o borrarlos.
                  </p>
                  <div className="row">
                    <ConfirmAction
                      key="otras"
                      label={spare.length === 1 ? `Borrar ${spare[0].name}` : "Borrar las otras opciones"}
                      question={`¿Borrar ${spare.map((o) => `${o.name} (${o.models} ${o.models === 1 ? "modelo" : "modelos"})`).join(", ")}? No se puede deshacer. Las fichas no se borran.`}
                      yes="Sí, borrar"
                      busyLabel="Borrando…"
                      busy={busy}
                      danger
                      onConfirm={removeSpare}
                    />
                  </div>
                </section>
              )}
              <Versions versions={versions} meta={meta} onPdf={makePdf} pdfBusy={pdf === "preparando"} />
            </>
          )}

          {!locked && step === "modelos" && (
            <StepModels
              meta={meta}
              items={s.items}
              fichas={fichas}
              pageOf={pageOf}
              onAdd={addModels}
              onRemove={removeModel}
              onMove={moveItem}
              onSort={sortByType}
              onSet={(id, patch) => {
                update({ items: s.items.map((i) => (i.fichaId === id ? { ...i, ...patch } : i)) });
                show(`modelo:${id}`);
              }}
              onShow={(id) => show(`modelo:${id}`)}
            />
          )}
          {!locked && step === "diseno" && <StepDesign s={s} brochure={brochure} pages={pages} fichas={fichas} update={update} />}
          {!locked && step === "fotos" && (
            <StepPhotos
              s={s}
              pages={pages}
              fichas={fichas}
              ownPhotos={ownPhotos}
              library={library}
              defaults={defaults}
              tab={tab}
              onTab={setTab}
              onUploaded={(p) => setUploaded((prev) => [p, ...prev])}
              update={update}
              onFocus={show}
            />
          )}
          {!locked && step === "publicar" && (
            <>
              <Review checks={checks} onGo={goTo} />
              <section className="card" aria-labelledby="b-publicar">
                <h2 id="b-publicar">Publicar</h2>
                <p className="muted small">
                  {live
                    ? `El link muestra la versión ${live.version} (${when(live.publishedAt)}). Al publicar, quien lo abra verá esta.`
                    : meta.retired
                      ? "Este brochure está retirado. Al publicarlo, el mismo link vuelve a funcionar."
                      : "Se activa el link para clientes y se prepara el PDF."}
                </p>
                <div className="row">
                  <button type="button" className="btn" disabled={blocked || busy} onClick={publish}>
                    {busy ? "Un momento…" : live ? `Publicar la versión ${live.version + 1}` : "Publicar brochure"}
                  </button>
                  {s.items.length > 0 && (
                    <a className="btn ghost" href={`/api/brochures/${meta.slug}/pdf?borrador=1`} target="_blank" rel="noreferrer">
                      Ver PDF del borrador
                    </a>
                  )}
                </div>
                {blocked && <p className="help">Corrige lo que falta para poder publicar.</p>}
              </section>
              <Versions versions={versions} meta={meta} onPdf={makePdf} pdfBusy={pdf === "preparando"} />
              <section className="card danger-zone" aria-labelledby="b-quitar">
                <h2 id="b-quitar">{live ? "Retirar" : "Borrar"}</h2>
                <p className="muted small">{live ? "Para que los clientes dejen de ver este brochure." : "Borra este brochure y su link. Las fichas no se borran."}</p>
                <div className="row">
                  {live ? retire : <ConfirmAction key="borrar" label="Borrar brochure" question={`¿Borrar ${title}? No se puede deshacer.`} yes="Sí, borrar" busyLabel="Borrando…" busy={busy} danger onConfirm={remove} />}
                </div>
              </section>
            </>
          )}

          {!locked && (
            <div className="step-foot">
              {stepIndex > 0 && (
                <button type="button" className="btn ghost" onClick={() => goTo(STEPS[stepIndex - 1].key)}>
                  ← <span className="wide-only">{STEPS[stepIndex - 1].label}</span>
                  <span className="narrow-only">Atrás</span>
                </button>
              )}
              <button type="button" className="btn ghost narrow-only" onClick={() => setReading(Math.max(0, pageIndex(pages, focus?.target)))}>
                Vista previa
              </button>
              {stepIndex < STEPS.length - 1 && (
                <button type="button" className="btn next" onClick={() => goTo(STEPS[stepIndex + 1].key)}>
                  <span className="wide-only">Seguir a {STEPS[stepIndex + 1].label}</span>
                  <span className="narrow-only">Seguir</span> →
                </button>
              )}
            </div>
          )}
        </div>

        <aside className="editor-side" aria-labelledby="b-vista">
          <div className="row between">
            <h2 id="b-vista">
              Vista previa <span className="small muted">{pages.length} páginas</span>
            </h2>
            <button type="button" className="btn ghost small-btn" onClick={() => setReading(0)}>
              Hojear
            </button>
          </div>
          <Preview brochure={brochure} pages={pages} focus={focus} onOpen={setReading} />
        </aside>
      </div>

      {reading !== null && (
        <Reader
          item={{ id: meta.id, slug: meta.slug, title: textsOf(brochure).coverTitle, periodLabel: periodLabel(brochure.period), status: "borrador", data: brochure }}
          startPage={reading}
          editLink={false}
          onClose={() => setReading(null)}
        />
      )}
    </div>
  );
}

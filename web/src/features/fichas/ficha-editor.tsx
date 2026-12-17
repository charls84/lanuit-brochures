"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { BackupNotice, SaveBar } from "@/components/save-bar";
import { useLeaveGuard } from "@/lib/leave-guard";
import { useBackup } from "@/lib/use-backup";
import type { ComboKey } from "@/features/brochure/fonts";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { formatFor, orientation, pickPhoto } from "@/features/brochure/photos";
import type { BrochureModel } from "@/features/brochure/types";
import { createBrand } from "@/features/marcas/actions";
import type { Framing } from "@/lib/db/schema";
import { CATEGORIES } from "@/lib/db/schema";
import { CENTER, PHOTO_FORMATS, type PhotoFormat } from "@/lib/images/sizes";
import { CATEGORY_LABELS, MAX_BODY_WORDS, countWords, normalizeText } from "@/lib/db/validation";
import { deleteFicha, saveFicha } from "./actions";
import type { BrandView, FichaView } from "./data";
import { toPageImage } from "./page-preview";
import { PageView, type Shape } from "./page-view";
import { PhotoFormats } from "./photo-formats";
import { PhotoGuide } from "./photo-guide";
import { PhotoInfo } from "./photo-info";
import { PhotoSlot } from "./photo-slot";

type Category = (typeof CATEGORIES)[number];
type Draft = { name: string; variant: string; brandId: string; designer: string; category: Category; body: string; codes: string; framing: Framing; framings: Record<PhotoFormat, Framing | null> };
type Tab = "datos" | "fotos" | "detalle";
const TABS: { key: Tab; label: string }[] = [
  { key: "datos", label: "Datos y texto" },
  { key: "fotos", label: "Fotos" },
  { key: "detalle", label: "Dibujo y producto" },
];

const framingsOf = (ficha: FichaView | null) => Object.fromEntries(PHOTO_FORMATS.map((f) => [f, ficha?.formats[f].framing ?? null])) as Record<PhotoFormat, Framing | null>;
/** Cambia cuando se sube o se quita una foto: el servidor devuelve su encuadre al inicial. */
const photosKey = (ficha: FichaView | null) => [ficha?.photos.ambiente?.id, ...PHOTO_FORMATS.map((f) => ficha?.formats[f].photo?.id)].join();
const NEW_BRAND = "__nueva__";

function draftOf(ficha: FichaView | null, brands: BrandView[]): Draft {
  return {
    name: ficha?.name ?? "",
    variant: ficha?.variant ?? "",
    brandId: ficha?.brandId ?? brands[0]?.id ?? "",
    designer: ficha?.designer ?? "",
    category: ficha?.category ?? "apliques",
    body: ficha?.body ?? "",
    codes: ficha?.inventoryCodes.join(", ") ?? "",
    framing: ficha?.framing ?? CENTER,
    framings: framingsOf(ficha),
  };
}

/**
 * Formulario de la ficha con la página en vivo al lado. El texto, los datos y el encuadre se guardan con
 * "Guardar ficha"; las imágenes se guardan apenas se suben (vienen en `photos`, armadas en el servidor).
 */
export function FichaEditor({
  ficha,
  brands,
  others,
}: {
  ficha: FichaView | null;
  brands: BrandView[];
  /** Textos de las demás fichas, para avisar si se repite uno. */
  others: { id: string; name: string; body: string }[];
}) {
  const router = useRouter();
  const ids = useId();
  const initial = draftOf(ficha, brands);
  const [draft, setDraft] = useState<Draft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [showExtras, setShowExtras] = useState(false);
  const [tab, setTab] = useState<Tab>(ficha ? "fotos" : "datos");
  const [simTemplate, setSimTemplate] = useState<TemplateKey>("galeria");
  const [shape, setShape] = useState<Shape>(() => orientation({ ambient: toPageImage(ficha?.photos.ambiente ?? null) }));
  const [simCombo, setSimCombo] = useState<ComboKey>("clasica");
  const [addingBrand, setAddingBrand] = useState(brands.length === 0);
  const [brandName, setBrandName] = useState("");
  const [brandMsg, setBrandMsg] = useState<string | null>(null);
  const [brandBusy, startBrand] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();

  const photos = photosKey(ficha);
  const [framingFor, setFramingFor] = useState(photos);
  if (framingFor !== photos) {
    setFramingFor(photos);
    setDraft((d) => ({ ...d, framing: ficha?.framing ?? CENTER, framings: framingsOf(ficha) }));
  }

  // `initial` sale de lo guardado: después de guardar, el servidor lo actualiza y los cambios quedan en cero.
  // Se compara como lo guarda el servidor (sin espacios sobrantes, códigos como lista): así el aviso desaparece al guardar.
  const clean = (d: Draft) => ({
    ...d,
    name: d.name.trim(),
    variant: d.variant.trim(),
    designer: d.designer.trim(),
    body: d.body.trim(),
    codes: d.codes.split(/[\n,;]+/).map((c) => c.trim()).filter(Boolean).join(", "),
  });
  const unsaved = JSON.stringify(clean(draft)) !== JSON.stringify(clean(initial));

  const backup = useBackup({ key: `ficha:${ficha?.id ?? "nueva"}`, value: draft, dirty: unsaved, base: JSON.stringify(initial) });
  /** Vuelve a lo guardado. En la pantalla de crear la deja en blanco: se conserva al salir, y si no se podría crear dos veces la misma ficha. */
  function startOver() {
    setDraft(initial);
    setErrors({});
    setStatus(null);
    backup.clear();
  }
  useLeaveGuard(
    unsaved && !deleting
      ? {
          kind: "cambios",
          title: ficha ? "¿Guardar los cambios de la ficha?" : "¿Guardar la ficha nueva?",
          text: ficha ? "Cambiaste datos o el encuadre y todavía no los guardas." : "Queda creada con lo que escribiste y después le subes las imágenes.",
          save: async () => {
            const result = await send();
            if (!result.ok) return result.message;
            if (ficha) backup.clear();
            else startOver();
            return null;
          },
          discard: startOver,
        }
      : null,
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setStatus(null);
  };

  const words = countWords(draft.body);
  const twin = draft.body.trim() ? others.find((o) => o.id !== ficha?.id && normalizeText(o.body) === normalizeText(draft.body)) : undefined;
  const brand = brands.find((b) => b.id === draft.brandId);
  const missing = [!draft.body.trim() && "el texto", !ficha?.photos.ambiente && "la foto de ambiente"].filter(Boolean) as string[];

  const model: BrochureModel = {
    fichaId: ficha?.id ?? "nueva",
    name: draft.name.trim() || "Nombre del modelo",
    variant: draft.variant.trim() || null,
    brand: brand?.name ?? "Marca",
    brandLogo: toPageImage(brand?.logo ?? null),
    category: draft.category,
    designer: draft.designer.trim() || null,
    body: draft.body,
    ambient: toPageImage(ficha?.photos.ambiente ?? null),
    framing: draft.framing,
    formats: Object.fromEntries(PHOTO_FORMATS.map((f) => [f, { image: toPageImage(ficha?.formats[f].photo ?? null), framing: draft.framings[f] }])),
    dimension: toPageImage(ficha?.photos.dibujo ?? null),
    product: toPageImage(ficha?.photos.producto ?? null),
    featured: false,
    comingSoon: false,
  };

  const format: PhotoFormat = shape === "completa" ? "completa" : formatFor(simTemplate, shape);
  /** Ver un formato: la página de al lado pasa al estilo y la forma que lo usan. */
  function showFormat(f: PhotoFormat) {
    setShape(f === "alta" ? "vertical" : f);
    if (f === "alta") tryTemplate("revista");
    else if (f === "vertical" && simTemplate === "revista") tryTemplate("galeria");
  }
  /** Ver la ficha en otra plantilla, con la tipografía que trae. */
  function tryTemplate(t: TemplateKey) {
    setSimTemplate(t);
    setSimCombo(TEMPLATES[t].combo);
  }

  async function send() {
    const result = await saveFicha({
        id: ficha?.id,
        name: draft.name,
        variant: draft.variant,
        brandId: draft.brandId,
        designer: draft.designer,
        category: draft.category,
        body: draft.body,
        inventoryCodes: draft.codes,
        framing: draft.framing,
        framings: draft.framings,
      });
    setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
    if (!result.ok && result.fieldErrors) setTab("datos");
    setStatus({ ok: result.ok, message: result.message });
    return result;
  }

  function onSave() {
    startSave(async () => {
      const result = await send();
      if (!result.ok || ficha) return;
      startOver();
      router.push(`/fichas/${result.id}`);
    });
  }

  function onAddBrand() {
    startBrand(async () => {
      const result = await createBrand(brandName);
      setBrandMsg(result.message);
      if (result.ok) {
        set("brandId", result.id);
        setBrandName("");
        setAddingBrand(false);
      }
    });
  }

  function onDelete() {
    if (!ficha) return;
    startDelete(async () => {
      const result = await deleteFicha(ficha.id);
      if (result.ok) {
        router.push("/fichas");
      } else {
        setConfirmDelete(false);
        setStatus(result);
      }
    });
  }

  const fid = (name: string) => `${ids}-${name}`;
  const err = (name: string) =>
    errors[name] ? (
      <span className="err" id={`${fid(name)}-err`}>
        {errors[name]}
      </span>
    ) : null;
  const described = (name: string, help = false) =>
    [help && `${fid(name)}-help`, errors[name] && `${fid(name)}-err`].filter(Boolean).join(" ") || undefined;

  return (
    <>
    <SaveBar
      title={draft.name.trim() || "Ficha nueva"}
      label={ficha ? "Guardar ficha" : "Crear ficha"}
      unsaved={unsaved}
      saving={saving}
      disabled={!!ficha && !unsaved}
      status={status}
      onSave={onSave}
    />
    <BackupNotice
      found={backup.found}
      onRecover={(value) => {
        setDraft({ ...initial, ...value });
        backup.clear();
      }}
      onDismiss={backup.clear}
    />
    <div className="ficha">
      <div className="ficha-side">
        {ficha && (
          <div className="tabs" role="group" aria-label="Partes de la ficha">
            {TABS.map((t) => (
              <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        {tab === "datos" && (
          <>
        <section className="card form" aria-labelledby={fid("datos")}>
          <h2 id={fid("datos")}>Datos del modelo</h2>

          <div className="field">
            <label htmlFor={fid("name")}>Nombre del modelo</label>
            <input id={fid("name")} value={draft.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} aria-describedby={described("name")} />
            {err("name")}
          </div>

          <div className="field">
            <label htmlFor={fid("variant")}>Variante (opcional)</label>
            <input id={fid("variant")} value={draft.variant} onChange={(e) => set("variant", e.target.value)} aria-describedby={described("variant", true)} />
            <span className="help" id={`${fid("variant")}-help`}>
              Aparece junto al nombre. Por ejemplo: Modular, Glass o Mini.
            </span>
          </div>

          <div className="field">
            <label htmlFor={fid("brandId")}>Marca</label>
            <select
              id={fid("brandId")}
              value={addingBrand ? NEW_BRAND : draft.brandId}
              onChange={(e) => {
                if (e.target.value === NEW_BRAND) {
                  setAddingBrand(true);
                  setBrandMsg(null);
                } else {
                  setAddingBrand(false);
                  set("brandId", e.target.value);
                }
              }}
              aria-invalid={!!errors.brandId}
              aria-describedby={described("brandId")}
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
              <option value={NEW_BRAND}>Agregar otra marca…</option>
            </select>
            {addingBrand && (
              <div className="row">
                <input
                  aria-label="Nombre de la marca nueva"
                  placeholder="Nombre de la marca"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      onAddBrand();
                    }
                  }}
                />
                <button type="button" className="btn" disabled={brandBusy || !brandName.trim()} onClick={onAddBrand}>
                  {brandBusy ? "Agregando…" : "Agregar marca"}
                </button>
              </div>
            )}
            {brandMsg && (
              <span className="help" role="status">
                {brandMsg}
              </span>
            )}
            {err("brandId")}
          </div>

          <div className="field">
            <label htmlFor={fid("designer")}>Diseñador (opcional)</label>
            <input id={fid("designer")} value={draft.designer} onChange={(e) => set("designer", e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor={fid("category")}>Tipo de luminaria</label>
            <select id={fid("category")} value={draft.category} onChange={(e) => set("category", e.target.value as Category)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor={fid("body")}>Texto de la página</label>
            <textarea id={fid("body")} rows={6} value={draft.body} onChange={(e) => set("body", e.target.value)} aria-invalid={!!errors.body} aria-describedby={described("body", true)} />
            <span className={`help${words > MAX_BODY_WORDS ? " warn" : ""}`} id={`${fid("body")}-help`} aria-live="polite">
              {words > MAX_BODY_WORDS
                ? `${words} palabras. Con más de ${MAX_BODY_WORDS}, el texto puede no caber en la página.`
                : `${words} de ${MAX_BODY_WORDS} palabras.`}
              {twin && ` Este texto es igual al de ${twin.name}.`}
            </span>
            {err("body")}
          </div>

          <div className="field">
            <label htmlFor={fid("codes")}>Códigos de referencia (opcional)</label>
            <input id={fid("codes")} value={draft.codes} onChange={(e) => set("codes", e.target.value)} aria-describedby={described("codes", true)} />
            <span className="help" id={`${fid("codes")}-help`}>
              Los códigos de este modelo en el inventario, separados por comas.
            </span>
          </div>

          <div className="row save-row">
            <button type="button" className="btn" disabled={saving || (!!ficha && !unsaved)} onClick={onSave}>
              {saving ? "Guardando…" : ficha ? "Guardar ficha" : "Crear ficha"}
            </button>
            {status && !status.ok && <span className="small error-text">{status.message}</span>}
          </div>
        </section>
        {!ficha && (
          <section className="card" aria-labelledby={fid("imagenes")}>
            <h2 id={fid("imagenes")}>Después, las fotos</h2>
            <p className="small muted">Crea la ficha y sube al menos la foto principal. Estas son las medidas ideales de cada formato.</p>
            <PhotoGuide />
          </section>
        )}
        {ficha && (
          <section className="card danger-zone" aria-labelledby={fid("borrar")}>
            <h2 id={fid("borrar")}>Borrar ficha</h2>
            {confirmDelete ? (
              <div className="row">
                <span className="small">¿Borrar {ficha.name}? No se puede deshacer.</span>
                <button type="button" className="btn danger" disabled={deleting} onClick={onDelete}>
                  {deleting ? "Borrando…" : "Sí, borrar"}
                </button>
                <button type="button" className="btn ghost" disabled={deleting} onClick={() => setConfirmDelete(false)}>
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="row">
                <span className="small muted">Solo se puede borrar si no está en ningún brochure.</span>
                <button type="button" className="btn ghost" onClick={() => setConfirmDelete(true)}>
                  Borrar ficha
                </button>
              </div>
            )}
          </section>
        )}
          </>
        )}
        {ficha && tab === "fotos" && <PhotoFormats ficha={ficha} model={model} framings={draft.framings} selected={format} onSelect={showFormat} onFraming={(f, framing) => set("framings", { ...draft.framings, [f]: framing })} />}
        {ficha && tab === "detalle" && (
          <>
            {(["dibujo", "producto"] as const).map((kind) => (
              <PhotoSlot key={kind} fichaId={ficha.id} kind={kind} asset={ficha.photos[kind]}>
                <PhotoInfo kind={kind} asset={ficha.photos[kind]} />
              </PhotoSlot>
            ))}
          </>
        )}
      </div>

      <PageView
        model={model}
        category={draft.category}
        pick={pickPhoto(model, format)}
        missing={missing}
        style={simTemplate}
        shape={shape}
        combo={simCombo}
        showExtras={showExtras}
        onStyle={tryTemplate}
        onShape={setShape}
        onCombo={setSimCombo}
        onExtras={setShowExtras}
      />
    </div>
    </>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { BackupNotice, SaveBar } from "@/components/save-bar";
import { useLeaveGuard } from "@/lib/leave-guard";
import { useBackup } from "@/lib/use-backup";
import { COMBOS, type ComboKey } from "@/features/brochure/fonts";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import type { BrochureModel } from "@/features/brochure/types";
import { createBrand } from "@/features/marcas/actions";
import type { Framing } from "@/lib/db/schema";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS, MAX_BODY_WORDS, countWords, normalizeText } from "@/lib/db/validation";
import { deleteFicha, saveFicha } from "./actions";
import type { BrandView, FichaView } from "./data";
import { FramingControls } from "./framing-controls";
import { PagePreview, toPageImage } from "./page-preview";
import { PhotoFit } from "./photo-fit";
import { PhotoGuide } from "./photo-guide";

type Category = (typeof CATEGORIES)[number];
type Draft = { name: string; variant: string; brandId: string; designer: string; category: Category; body: string; codes: string; framing: Framing; framingRevista: Framing | null };

const CENTER: Framing = { x: 50, y: 50, zoom: 1 };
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
    framingRevista: ficha?.framingRevista ?? null,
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
  ambientSlot,
  photos,
}: {
  ficha: FichaView | null;
  brands: BrandView[];
  /** Textos de las demás fichas, para avisar si se repite uno. */
  others: { id: string; name: string; body: string }[];
  /** La foto de ambiente va aparte: debajo se ve cómo queda en cada plantilla. */
  ambientSlot?: ReactNode;
  photos?: ReactNode;
}) {
  const router = useRouter();
  const ids = useId();
  const initial = draftOf(ficha, brands);
  const [draft, setDraft] = useState<Draft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [showExtras, setShowExtras] = useState(false);
  const [simTemplate, setSimTemplate] = useState<TemplateKey>("galeria");
  const [simCombo, setSimCombo] = useState<ComboKey>("clasica");
  const [addingBrand, setAddingBrand] = useState(brands.length === 0);
  const [brandName, setBrandName] = useState("");
  const [brandMsg, setBrandMsg] = useState<string | null>(null);
  const [brandBusy, startBrand] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);

  // Foto de ambiente nueva: el servidor devuelve el encuadre al centro; el formulario lo sigue.
  const ambientId = ficha?.photos.ambiente?.id ?? null;
  const [framingFor, setFramingFor] = useState(ambientId);
  if (framingFor !== ambientId) {
    setFramingFor(ambientId);
    setDraft((d) => ({ ...d, framing: ficha?.framing ?? CENTER, framingRevista: ficha?.framingRevista ?? null }));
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
    framingRevista: draft.framingRevista,
    dimension: toPageImage(ficha?.photos.dibujo ?? null),
    product: toPageImage(ficha?.photos.producto ?? null),
    featured: false,
    comingSoon: false,
  };

  const ambient = ficha?.photos.ambiente;
  const ambientSize = ambient?.width && ambient.height ? { width: ambient.width, height: ambient.height } : null;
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
        framingRevista: draft.framingRevista,
      });
    setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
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
    <div className="editor with-bar">
      <div className="editor-main">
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

        {ficha ? (
          <>
            <div className="row between">
              <h2>Imágenes</h2>
              <span className="help">Las imágenes se guardan apenas las subes.</span>
            </div>
            {ambientSlot}
            {ambientSize && <PhotoFit model={model} size={ambientSize} category={draft.category} selected={simTemplate} onSelect={tryTemplate} />}
            {photos}
          </>
        ) : (
          <section className="card" aria-labelledby={fid("imagenes")}>
            <h2 id={fid("imagenes")}>Imágenes</h2>
            <p className="small muted">Crea la ficha para subir la foto de ambiente, el dibujo de dimensiones y la foto de producto. Ten lista una foto de ambiente con estas medidas.</p>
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
      </div>

      <aside className="editor-side" aria-labelledby={fid("vista")}>
        <div className="row between">
          <h2 id={fid("vista")}>Así se ve la página</h2>
          {missing.length === 0 ? <span className="chip ok">Completa</span> : <span className="chip warn">Falta {missing.join(" y ")}</span>}
        </div>
        {/* Atajo con el mouse; el botón "Ver en grande" es el acceso con teclado. */}
        <div className="page-button" onClick={() => dialog.current?.showModal()}>
          <PagePreview model={model} category={draft.category} showExtras={showExtras} template={simTemplate} combo={simCombo} />
        </div>
        <div className="row">
          <button type="button" className="btn ghost" onClick={() => dialog.current?.showModal()}>
            Ver en grande
          </button>
          <label className="chk small">
            <input type="checkbox" checked={showExtras} onChange={(e) => setShowExtras(e.target.checked)} /> Mostrar marca, tipo y diseñador
          </label>
        </div>

        <div className="card form sim">
          <div className="field">
            <label htmlFor={fid("sim-tpl")}>Probar una plantilla</label>
            <select id={fid("sim-tpl")} value={simTemplate} onChange={(e) => tryTemplate(e.target.value as TemplateKey)}>
              {(Object.keys(TEMPLATES) as TemplateKey[]).map((t) => (
                <option key={t} value={t}>
                  {TEMPLATES[t].name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={fid("sim-combo")}>Probar una tipografía</label>
            <select id={fid("sim-combo")} value={simCombo} onChange={(e) => setSimCombo(e.target.value as ComboKey)} aria-describedby={fid("sim-help")}>
              {(Object.keys(COMBOS) as ComboKey[]).map((k) => (
                <option key={k} value={k}>
                  {COMBOS[k].name}: {COMBOS[k].title} + {COMBOS[k].text}
                </option>
              ))}
            </select>
            <span className="help" id={fid("sim-help")}>
              Es solo para ver esta ficha. La plantilla y la tipografía reales se eligen en cada brochure.
            </span>
          </div>
        </div>

        {ficha?.photos.ambiente && (
          <FramingControls
            general={draft.framing}
            revista={draft.framingRevista}
            template={simTemplate}
            onTemplate={tryTemplate}
            onGeneral={(f) => set("framing", f)}
            onRevista={(f) => set("framingRevista", f)}
          />
        )}

        <p className="help">La página se arma sola con el diseño de La Nuit. El número cambia según el brochure.</p>
      </aside>

      <dialog ref={dialog} className="page-dialog" aria-label={`Página de ${model.name} en grande`} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <div className="page-dialog-in">
          <PagePreview model={model} category={draft.category} showExtras={showExtras} template={simTemplate} combo={simCombo} />
        </div>
        <button type="button" className="btn" onClick={() => dialog.current?.close()} autoFocus>
          Cerrar
        </button>
      </dialog>
    </div>
    </>
  );
}

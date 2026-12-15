"use client";

/* eslint-disable @next/next/no-img-element -- logo ya optimizado en el almacenamiento */
import { useRef, useState, useTransition } from "react";
import { LaNuitLogo } from "@/components/la-nuit-logo";
import { useUnsavedGuard } from "@/lib/use-unsaved-guard";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { buildPages } from "@/features/brochure/pages";
import type { BrochureData, BrochureSettings } from "@/features/brochure/types";
import type { AssetView } from "@/features/fichas/data";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import { registerLaNuitLogo, removeLaNuitLogo, saveSettings, type SettingsInput } from "./actions";

type Values = Required<SettingsInput>;

const FIELDS: { key: keyof Values; label: string; help?: string; long?: boolean }[] = [
  { key: "introTitle", label: "Título de la introducción" },
  { key: "introText", label: "Texto de la introducción", long: true },
  { key: "tagline", label: "Lema", help: "Va en la portada, bajo el logo." },
  { key: "availabilityNote", label: "Nota de disponibilidad", help: 'Va en la introducción, después de "Stock al [fecha]".' },
  { key: "web", label: "Sitio web" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "instagram", label: "Instagram" },
];

export function SettingsForm({ initial, logo, base }: { initial: Values; logo: AssetView | null; base: BrochureData }) {
  const [values, setValues] = useState<Values>(initial);
  const [status, setStatus] = useState<{ ok: boolean; message: string; field?: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [logoStatus, setLogoStatus] = useState<string | null>(null);
  const [logoBusy, startLogo] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  // Se compara sin espacios sobrantes, como lo guarda el servidor.
  const clean = (v: Values) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]));
  const unsaved = JSON.stringify(clean(values)) !== JSON.stringify(clean(initial));

  useUnsavedGuard(unsaved);

  const settings: BrochureSettings = {
    ...values,
    logo: logo ? { printUrl: logo.screenUrl, screenUrl: logo.screenUrl, width: logo.width, height: logo.height } : null,
  };
  const preview: BrochureData = { ...base, settings };
  const pages = buildPages(preview).filter((p) => p.type === "cover" || p.type === "intro" || p.type === "back");

  async function onLogo(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) return setLogoStatus(problem);
    try {
      setLogoStatus("Subiendo logo… 0 %");
      const url = await uploadImage({ file, folder: "ajustes/logo", payload: { target: "lanuit", kind: "logo" }, onProgress: (p) => setLogoStatus(`Subiendo logo… ${p} %`) });
      setLogoStatus("Preparando el logo…");
      const result = await registerLaNuitLogo(url);
      setLogoStatus(result.message);
    } catch (error) {
      console.error(error);
      setLogoStatus("No pudimos subir el logo. Revisa tu conexión y vuelve a intentarlo.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="editor">
      <div className="editor-main">
        <section className="card form" aria-labelledby="aj-datos">
          <h2 id="aj-datos">Datos de La Nuit</h2>
          {FIELDS.map((f) => (
            <div className="field" key={f.key}>
              <label htmlFor={`aj-${f.key}`}>{f.label}</label>
              {f.long ? (
                <textarea id={`aj-${f.key}`} rows={3} value={values[f.key]} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} aria-invalid={status?.field === f.key} />
              ) : (
                <input id={`aj-${f.key}`} value={values[f.key]} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} aria-invalid={status?.field === f.key} />
              )}
              {f.help && <span className="help">{f.help}</span>}
            </div>
          ))}
          <div className="row save-row">
            <button type="button" className="btn" disabled={saving || !unsaved} onClick={() => startSave(async () => setStatus(await saveSettings(values)))}>
              {saving ? "Guardando…" : "Guardar ajustes"}
            </button>
            {unsaved && !saving && <span className="chip warn">Cambios sin guardar</span>}
            <span role="status" aria-live="polite" className={`small ${status ? (status.ok ? "ok-text" : "error-text") : ""}`}>
              {status?.message}
            </span>
          </div>
          <p className="help">Los cambios aplican a los borradores y a los brochures nuevos. Un brochure publicado conserva los datos con los que se publicó.</p>
        </section>

        <section className="card" aria-labelledby="aj-logo">
          <h2 id="aj-logo">Logo de La Nuit</h2>
          <div className="row">
            <div className="brand-logo dark">{logo ? <img src={logo.screenUrl} alt="Logo de La Nuit" /> : <LaNuitLogo variant="oscuro" />}</div>
            <input ref={fileInput} type="file" accept={ALLOWED_IMAGE_TYPES.join(",")} hidden onChange={(e) => onLogo(e.target.files?.[0])} aria-label="Logo de La Nuit" />
            <button type="button" className="btn ghost" disabled={logoBusy} onClick={() => fileInput.current?.click()}>
              {logo ? "Cambiar logo" : "Usar otro logo"}
            </button>
            {logo && (
              <button type="button" className="btn ghost" disabled={logoBusy} onClick={() => startLogo(async () => setLogoStatus((await removeLaNuitLogo()).message))}>
                Volver al logo oficial
              </button>
            )}
          </div>
          {logoStatus && (
            <span className="small" role="status" aria-live="polite">
              {logoStatus}
            </span>
          )}
          <p className="help">Los brochures usan el logo oficial y cada plantilla lo ajusta a su fondo. Sube otro solo si lo necesitas, por ejemplo una versión de temporada: PNG con fondo transparente, en dorado o blanco, de al menos 800 px de ancho.</p>
        </section>
      </div>

      <aside className="editor-side" aria-labelledby="aj-vista">
        <h2 id="aj-vista">Así se ve</h2>
        <div className="mini-pages settings-pages">
          <BrochureFrame b={preview}>
            {pages.map((p, i) => (
              <PageView key={i} page={p} b={preview} mode="screen" />
            ))}
          </BrochureFrame>
        </div>
        <p className="help">Portada, introducción y contraportada {base.models.length ? "del brochure más reciente" : "de un brochure de muestra"}.</p>
      </aside>
    </div>
  );
}

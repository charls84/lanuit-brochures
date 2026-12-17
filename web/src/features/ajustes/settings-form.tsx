"use client";

/* eslint-disable @next/next/no-img-element -- logo ya optimizado en el almacenamiento */
import { Fragment, useRef, useState, useTransition } from "react";
import { LaNuitLogo } from "@/components/la-nuit-logo";
import { BackupNotice, SaveBar } from "@/components/save-bar";
import { useLeaveGuard, useUploadGuard } from "@/lib/leave-guard";
import { useBackup } from "@/lib/use-backup";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { buildPages } from "@/features/brochure/pages";
import { TEXT_INFO, TITLE_KINDS, TITLE_KIND_LABELS } from "@/features/brochure/texts";
import type { BrochureData, BrochureSettings, BrochureTitles } from "@/features/brochure/types";
import type { AssetView } from "@/features/fichas/data";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import { registerLaNuitLogo, removeLaNuitLogo, saveSettings } from "./actions";

type Values = Omit<BrochureSettings, "logo" | "titles" | "closing"> & { closing: string; titles: BrochureTitles };
type TextField = Exclude<keyof Values, "titles">;

const GROUPS: { title: string; fields: { key: TextField; label: string; help?: string; long?: boolean }[] }[] = [
  {
    title: "Introducción",
    fields: [
      { key: "introTitle", label: "Título" },
      { key: "introText", label: "Texto", long: true },
      { key: "availabilityNote", label: "Nota de disponibilidad", help: 'Va después de "Stock al [fecha]".' },
    ],
  },
  {
    title: "Contraportada",
    fields: [
      { key: "closing", label: "Frase de cierre (opcional)", help: "Va entre el logo y los datos de contacto." },
      { key: "web", label: "Sitio web" },
      { key: "whatsapp", label: "WhatsApp" },
      { key: "instagram", label: "Instagram" },
    ],
  },
];

export function SettingsForm({ initial, logo, base }: { initial: Values; logo: AssetView | null; base: BrochureData }) {
  const [values, setValues] = useState<Values>(initial);
  const [status, setStatus] = useState<{ ok: boolean; message: string; field?: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [logoStatus, setLogoStatus] = useState<string | null>(null);
  const [logoBusy, startLogo] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  // Se compara sin espacios sobrantes, como lo guarda el servidor.
  const clean = (v: Values) => JSON.stringify(v, (_, x) => (typeof x === "string" ? x.trim() : x));
  const unsaved = clean(values) !== clean(initial);

  const backup = useBackup({ key: "ajustes", value: values, dirty: unsaved, base: clean(initial) });
  async function send() {
    const result = await saveSettings(values);
    setStatus(result);
    return result;
  }
  useLeaveGuard(
    unsaved
      ? {
          kind: "cambios",
          title: "¿Guardar los ajustes?",
          text: "Cambiaste los textos predeterminados y todavía no los guardas.",
          save: async () => {
            const result = await send();
            if (result.ok) backup.clear();
            return result.ok ? null : result.message;
          },
          discard: () => {
            setValues(initial);
            setStatus(null);
            backup.clear();
          },
        }
      : null,
  );
  const [uploading, setUploading] = useState(false);
  useUploadGuard(uploading);

  const settings: BrochureSettings = {
    ...values,
    logo: logo ? { printUrl: logo.screenUrl, screenUrl: logo.screenUrl, width: logo.width, height: logo.height } : null,
  };
  // Sin los textos propios del brochure de muestra: aquí se ven los predeterminados.
  const preview: BrochureData = { ...base, settings, texts: undefined };
  const pages = buildPages(preview).filter((p, i, all) => ["cover", "intro", "index", "back"].includes(p.type) && all.findIndex((x) => x.type === p.type) === i);

  const field = ({ key, label, help, long }: (typeof GROUPS)[number]["fields"][number]) => {
    const common = { id: `aj-${key}`, value: values[key], maxLength: TEXT_INFO[key].max, "aria-invalid": status?.field === key };
    return (
      <div className="field" key={key}>
        <label htmlFor={`aj-${key}`}>{label}</label>
        {long ? <textarea rows={3} {...common} onChange={(e) => setValues({ ...values, [key]: e.target.value })} /> : <input type="text" {...common} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />}
        {help && <span className="help">{help}</span>}
      </div>
    );
  };

  async function onLogo(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) return setLogoStatus(problem);
    setUploading(true);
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
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <>
    <SaveBar title="Ajustes" label="Guardar ajustes" unsaved={unsaved} saving={saving} disabled={!unsaved} status={status} onSave={() => startSave(async () => void (await send()))} />
    <BackupNotice
      found={backup.found}
      onRecover={(value) => {
        setValues({ ...initial, ...value });
        backup.clear();
      }}
      onDismiss={backup.clear}
    />
    <div className="editor with-bar">
      <div className="editor-main">
        <section className="card form" aria-labelledby="aj-datos">
          <h2 id="aj-datos">Textos predeterminados</h2>
          <h3>Portada e índice</h3>
          {field({ key: "tagline", label: "Lema", help: "Va en la portada, bajo el logo." })}
          <div className="titles-grid">
            <span className="small muted">Tipo</span>
            <span className="small muted">Título de la portada</span>
            <span className="small muted">Título del índice</span>
            {TITLE_KINDS.map((kind) => (
              <Fragment key={kind}>
                <span>{TITLE_KIND_LABELS[kind]}</span>
                {(["cover", "index"] as const).map((where) => (
                  <input
                    key={where}
                    type="text"
                    value={values.titles[where][kind] ?? ""}
                    maxLength={TEXT_INFO[where === "cover" ? "coverTitle" : "indexTitle"].max}
                    aria-label={`Título de ${where === "cover" ? "la portada" : "el índice"}: ${TITLE_KIND_LABELS[kind]}`}
                    onChange={(e) => setValues({ ...values, titles: { ...values.titles, [where]: { ...values.titles[where], [kind]: e.target.value } } })}
                  />
                ))}
              </Fragment>
            ))}
          </div>
          <span className="help">{"{cliente}"} se reemplaza por el nombre del cliente.</span>
          {GROUPS.map((g) => (
            <Fragment key={g.title}>
              <h3>{g.title}</h3>
              {g.fields.map(field)}
            </Fragment>
          ))}
          <p className="help">Los cambios aplican a los brochures nuevos y a los borradores que no hayan ajustado ese texto. Lo publicado no cambia.</p>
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
        <p className="help">Con los textos predeterminados{base.models.length ? " y las fotos del brochure más reciente" : ""}.</p>
      </aside>
    </div>
    </>
  );
}

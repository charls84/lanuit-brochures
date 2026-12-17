"use client";

/* eslint-disable @next/next/no-img-element -- fotos ya optimizadas en el almacenamiento */
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { registerLibraryPhoto } from "@/features/biblioteca/actions";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { cutoffLabel, type Page } from "@/features/brochure/pages";
import { TEXT_INFO, TEXT_KEYS, type TextKey } from "@/features/brochure/texts";
import type { PageTexts } from "@/features/brochure/types";
import type { AssetView, FichaView } from "@/features/fichas/data";
import type { Framing } from "@/lib/db/schema";
import { formatSize, isLargeEnough, shapeOf, slotMinimum, type Size } from "@/lib/images/sizes";
import { useUploadGuard } from "@/lib/leave-guard";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import type { LibraryChoice } from "../data";
import { SLOTS, SLOT_IN_TEXT, SLOT_LABELS, type BuilderState, type PageTab, type Slot } from "../model";
import { strangerIn } from "./checks";
import type { Focus } from "./preview";

const CENTER: Framing = { x: 50, y: 50, zoom: 1 };
const AUTO_HELP: Record<Slot, string> = {
  cover: "Automática: la foto del primer modelo.",
  back: "Repite la foto de la portada.",
  intro: "Automática: la foto del segundo modelo.",
  index: "Automática: la foto del tercer modelo.",
  quote: "Sin foto: la cita va sobre el fondo de la plantilla.",
};
/** La opción de no elegir una foto. */
const AUTO_LABEL: Record<Slot, string> = { cover: "Automática", intro: "Automática", index: "Automática", back: "Igual a la portada", quote: "Sin foto" };
/** "Subir foto de contraportada", "Subir foto del índice". */
const UPLOAD_LABEL: Record<Slot, string> = { cover: "Subir foto de portada", intro: "Subir foto de introducción", index: "Subir foto del índice", back: "Subir foto de contraportada", quote: "Subir foto de la cita" };
const TABS = SLOTS.map((key) => ({ key, label: SLOT_LABELS[key] }));
const sizeOf = (a: { width: number | null; height: number | null } | null | undefined): Size | null => (a?.width && a.height ? { width: a.width, height: a.height } : null);

type Props = {
  s: BuilderState;
  pages: Page[];
  fichas: FichaView[];
  ownPhotos: AssetView[];
  library: LibraryChoice[];
  /** Los textos predeterminados de este brochure, para mostrarlos y poder volver a ellos. */
  defaults: PageTexts;
  tab: PageTab;
  onTab: (tab: PageTab) => void;
  /** Una foto recién subida: ya está en la biblioteca. */
  onUploaded: (photo: LibraryChoice) => void;
  update: (patch: Partial<BuilderState>) => void;
  onFocus: (target: Focus["target"]) => void;
};

/** Una pestaña por página: su foto y sus textos, juntos. */
export function StepPhotos(props: Props) {
  const { s, tab, onTab, onFocus, update } = props;
  return (
    <>
      <div className="filter page-tabs" role="group" aria-label="Página que estás ajustando">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => {
              onTab(key);
              onFocus(key);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "quote" ? (
        <>
          <QuoteTab s={s} update={update} onFocus={onFocus} />
          {s.quoteEnabled && <PhotoCard key="quote" {...props} slot="quote" />}
        </>
      ) : (
        <>
          <PhotoCard key={tab} {...props} slot={tab} />
          <TextsCard {...props} slot={tab} />
        </>
      )}
    </>
  );
}

function TextsCard({ s, slot, defaults, update, onFocus }: Props & { slot: Slot }) {
  const keys = TEXT_KEYS.filter((k) => TEXT_INFO[k].page === slot);
  const set = (key: TextKey, value: string | undefined) => {
    const texts = { ...s.texts };
    // Si queda igual al predeterminado no se guarda como cambio: así sigue a Ajustes.
    if (value === undefined || value === defaults[key]) delete texts[key];
    else texts[key] = value;
    update({ texts });
    onFocus(slot);
  };
  return (
    <section className="card form" aria-labelledby="b-textos">
      <div className="row between">
        <h2 id="b-textos">Textos de {SLOT_LABELS[slot].toLowerCase()}</h2>
        <span className="small muted">Solo cambian en este brochure</span>
      </div>
      {keys.map((key) => (
        <TextField key={key} name={key} value={s.texts[key] ?? defaults[key]} changed={s.texts[key] !== undefined} onChange={(v) => set(key, v)} onReset={() => set(key, undefined)} onFocus={() => onFocus(slot)} />
      ))}
      {slot === "intro" && (
        <div className="field">
          <label htmlFor="b-corte">Fecha de corte del stock</label>
          <input id="b-corte" type="date" value={s.stockCutoff} onFocus={() => onFocus("intro")} onChange={(e) => update({ stockCutoff: e.target.value })} aria-describedby="b-corte-help" />
          <span className="help" id="b-corte-help">
            {s.stockCutoff ? `Dice: "Stock al ${cutoffLabel(s.stockCutoff)}." y sigue la nota de disponibilidad.` : "Sin fecha, la introducción no dice a qué día corresponde el stock."}
          </span>
        </div>
      )}
      <p className="help">
        Los predeterminados de todos los brochures se cambian en <Link href="/ajustes">Ajustes</Link>.
      </p>
    </section>
  );
}

function TextField({ name, value, changed, onChange, onReset, onFocus }: { name: TextKey; value: string; changed: boolean; onChange: (v: string) => void; onReset: () => void; onFocus: () => void }) {
  const info = TEXT_INFO[name];
  const id = `bt-${name}`;
  const empty = !value.trim();
  const help: ReactNode = empty ? (
    info.required ? (
      "Vacío: se usa el predeterminado."
    ) : (
      "Vacío: no se muestra."
    )
  ) : value.length > info.fits ? (
    <span className="warn-text">Es largo ({value.length} letras) y puede no caber. Míralo en la vista previa.</span>
  ) : null;
  const common = { id, value, maxLength: info.max, onFocus, "aria-describedby": help ? `${id}-help` : undefined };
  return (
    <div className="field">
      <div className="row between">
        <label htmlFor={id}>{info.label}</label>
        {changed && (
          <button type="button" className="text-btn" onClick={onReset} aria-label={`Volver al predeterminado: ${info.label}`}>
            Volver al predeterminado
          </button>
        )}
      </div>
      {info.long ? <textarea rows={4} {...common} onChange={(e) => onChange(e.target.value)} /> : <input type="text" {...common} onChange={(e) => onChange(e.target.value)} />}
      {help && (
        <span className="help" id={`${id}-help`}>
          {help}
        </span>
      )}
    </div>
  );
}

function QuoteTab({ s, update, onFocus }: Pick<Props, "s" | "update" | "onFocus">) {
  const set = (patch: Partial<BuilderState>) => {
    update(patch);
    onFocus("quote");
  };
  return (
    <section className="card form" aria-labelledby="b-cita-t">
      <h2 id="b-cita-t">Página con una cita</h2>
      <label className="chk">
        <input type="checkbox" checked={s.quoteEnabled} onChange={(e) => set({ quoteEnabled: e.target.checked })} /> Agregar una página con una cita antes de la contraportada
      </label>
      {s.quoteEnabled && (
        <>
          <div className="field">
            <label htmlFor="b-cita">Cita</label>
            <textarea id="b-cita" rows={3} maxLength={400} value={s.quoteText} onChange={(e) => set({ quoteText: e.target.value })} />
            {!s.quoteText.trim() && <span className="help">La página aparece cuando escribas la cita.</span>}
          </div>
          <div className="field">
            <label htmlFor="b-autor">Autor (opcional)</label>
            <input id="b-autor" type="text" maxLength={120} value={s.quoteAuthor} onChange={(e) => set({ quoteAuthor: e.target.value })} />
          </div>
        </>
      )}
    </section>
  );
}

type Choice = { id: string; label: string; src: string; small: boolean };

function PhotoCard({ s, pages, fichas, ownPhotos, library, slot, onUploaded, update, onFocus }: Props & { slot: Slot }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  useUploadGuard(uploading);
  const current = s[slot];
  const min = slotMinimum(slot, s.template);
  const page = pages.find((p) => p.type === slot);
  const size = page && "photo" in page ? sizeOf(page.photo?.image) : null;
  const fromFicha = current ? fichas.find((f) => f.photos.ambiente?.id === current.assetId) : null;
  const fromLibrary = current ? library.find((p) => p.id === current.assetId) : null;
  const stranger = strangerIn(slot, s, fichas);

  const setSlot = (value: BuilderState[Slot]) => {
    update({ [slot]: value } as Partial<BuilderState>);
    onFocus(slot);
  };
  const choose = (assetId: string) => setSlot({ assetId, framing: fichas.find((f) => f.photos.ambiente?.id === assetId)?.framing ?? CENTER });
  const setFraming = (patch: Partial<Framing>) => current && setSlot({ ...current, framing: { ...current.framing, ...patch } });

  async function onFile(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) return setUpload(problem);
    setUploading(true);
    try {
      setUpload("Subiendo foto… 0 %");
      const url = await uploadImage({ file, folder: "biblioteca/foto", payload: { target: "biblioteca", kind: "portada" }, onProgress: (p) => setUpload(`Subiendo foto… ${p} %`) });
      setUpload("Preparando la foto…");
      const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 80);
      const result = await registerLibraryPhoto({ url, title: title ? title.charAt(0).toUpperCase() + title.slice(1) : undefined, pages: [slot] });
      if (!result.ok) return setUpload(result.message);
      const { assetId, title: savedTitle, pages: savedPages, ...rest } = result.photo;
      onUploaded({ ...rest, id: assetId, title: savedTitle, pages: savedPages });
      setSlot({ assetId, framing: CENTER });
      setUpload(`Foto puesta. También quedó en la biblioteca, en ${SLOT_LABELS[slot]}.`);
    } catch (error) {
      console.error(error);
      setUpload("No pudimos subir la foto. Revisa tu conexión y vuelve a intentarlo.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const isSmall = (a: AssetView) => {
    const z = sizeOf(a);
    return !z || !isLargeEnough(z, min);
  };
  const modelChoices: Choice[] = [
    ...s.items.flatMap((i) => {
      const f = fichas.find((x) => x.id === i.fichaId);
      return f?.photos.ambiente ? [{ id: f.photos.ambiente.id, label: `foto de ${f.name}`, src: f.photos.ambiente.screenUrl, small: isSmall(f.photos.ambiente) }] : [];
    }),
    ...ownPhotos.map((p, n) => ({ id: p.id, label: `foto propia ${n + 1}`, src: p.screenUrl, small: isSmall(p) })),
  ];
  // La foto de un modelo que ya no está sigue a la vista mientras esté puesta: así se entiende qué hay que cambiar.
  if (stranger?.photos.ambiente) modelChoices.unshift({ id: stranger.photos.ambiente.id, label: `foto de ${stranger.name}, que no está en el brochure`, src: stranger.photos.ambiente.screenUrl, small: isSmall(stranger.photos.ambiente) });

  // Biblioteca: las clasificadas para esta página van a la vista; las demás, plegadas. En cada grupo, primero las que alcanzan.
  const toChoices = (list: LibraryChoice[]): Choice[] =>
    list.map((p) => ({ id: p.id, label: `foto ${p.title ? `«${p.title}»` : "sin nombre"} de la biblioteca`, src: p.screenUrl, small: isSmall(p) })).sort((a, b) => Number(a.small) - Number(b.small));
  const ofPage = toChoices(library.filter((p) => p.pages.includes(slot)));
  const others = toChoices(library.filter((p) => !p.pages.includes(slot)));

  const renderChoice = (c: Choice) => {
    const label = `Usar la ${c.label}${c.small ? ". Es pequeña para esta página" : ""}`;
    return (
      <button key={c.id} type="button" className="choice" aria-pressed={current?.assetId === c.id} onClick={() => choose(c.id)} aria-label={label} title={label}>
        <img src={c.src} alt="" loading="lazy" />
        {c.small && <span className="choice-tag">Pequeña</span>}
      </button>
    );
  };

  return (
    <section className="card form" aria-labelledby="b-fotos">
      <div className="row between">
        <h2 id="b-fotos">Foto de {SLOT_IN_TEXT[slot]}</h2>
        <input ref={fileInput} type="file" accept={ALLOWED_IMAGE_TYPES.join(",")} hidden onChange={(e) => onFile(e.target.files?.[0])} aria-label={UPLOAD_LABEL[slot]} />
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
          {UPLOAD_LABEL[slot]}
        </button>
      </div>
      <p className="help size-line">
        Medida para {SLOT_IN_TEXT[slot]}
        {slot === "cover" && ` en la plantilla ${TEMPLATES[s.template as TemplateKey]?.name ?? s.template}`}: <strong>al menos {formatSize(min)}</strong>, {shapeOf(min).toLowerCase()}. JPG, PNG o WebP, hasta 30 MB.
      </p>
      <span className="small" role="status" aria-live="polite" hidden={!upload}>
        {upload}
      </span>

      <span className="choices-label">Fotos de los modelos</span>
      <div className="choices" role="group" aria-label={`Fotos de los modelos para ${SLOT_LABELS[slot].toLowerCase()}`}>
        <button type="button" className="choice auto" aria-pressed={!current} onClick={() => setSlot(null)}>
          {AUTO_LABEL[slot]}
        </button>
        {modelChoices.map(renderChoice)}
      </div>

      <span className="choices-label">
        Biblioteca: {SLOT_LABELS[slot].toLowerCase()} <Link href={`/biblioteca?pagina=${slot}`}>Abrir biblioteca</Link>
      </span>
      {ofPage.length > 0 ? (
        <div className="choices" role="group" aria-label={`Fotos de la biblioteca para ${SLOT_LABELS[slot].toLowerCase()}`}>
          {ofPage.map(renderChoice)}
        </div>
      ) : (
        <span className="help">Todavía no hay fotos de este tipo. Las que subas aquí quedan clasificadas solas.</span>
      )}
      {others.length > 0 && (
        <details className="more-photos" open={others.some((c) => c.id === current?.assetId)}>
          <summary>Otras fotos de la biblioteca ({others.length})</summary>
          <div className="choices" role="group" aria-label="Otras fotos de la biblioteca">
            {others.map(renderChoice)}
          </div>
        </details>
      )}

      {stranger ? (
        <div className="notice-box small" role="status">
          <strong>{stranger.name} no está en este brochure.</strong> {SLOT_LABELS[slot]} sigue mostrando su foto. Elige otra, o {AUTO_LABEL[slot]}.
        </div>
      ) : (
        <span className="help">{!current ? AUTO_HELP[slot] : fromFicha ? `Foto de ${fromFicha.name}.` : fromLibrary ? `Foto ${fromLibrary.title ? `«${fromLibrary.title}»` : "sin nombre"} de la biblioteca.` : "Foto propia."}</span>
      )}
      {size && !isLargeEnough(size, min, current?.framing.zoom ?? 1) && (
        <div className="notice-box small" role="status">
          <strong>La foto es pequeña para esta página.</strong> Mide {formatSize(size)}; se recomienda al menos {formatSize(min)}.
        </div>
      )}
      {current && (
        <details className="framing-inline" open>
          <summary>Encuadre en esta página</summary>
          <label htmlFor="sx">Mover a los lados</label>
          <input id="sx" type="range" min={0} max={100} step={1} value={current.framing.x} onChange={(e) => setFraming({ x: Number(e.target.value) })} />
          <label htmlFor="sy">Mover arriba o abajo</label>
          <input id="sy" type="range" min={0} max={100} step={1} value={current.framing.y} onChange={(e) => setFraming({ y: Number(e.target.value) })} />
          <label htmlFor="sz">Acercar</label>
          <input id="sz" type="range" min={1} max={2.5} step={0.05} value={current.framing.zoom} onChange={(e) => setFraming({ zoom: Number(e.target.value) })} />
          <div className="row">
            <button type="button" className="btn ghost small-btn" onClick={() => setFraming(CENTER)}>
              Centrar foto
            </button>
          </div>
        </details>
      )}
    </section>
  );
}

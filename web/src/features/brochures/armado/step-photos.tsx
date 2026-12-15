"use client";

/* eslint-disable @next/next/no-img-element -- fotos ya optimizadas en el almacenamiento */
import Link from "next/link";
import { useRef, useState } from "react";
import { registerLibraryPhoto } from "@/features/biblioteca/actions";
import { cutoffLabel, type Page } from "@/features/brochure/pages";
import type { AssetView, FichaView } from "@/features/fichas/data";
import type { Framing } from "@/lib/db/schema";
import { formatSize, isLargeEnough, slotMinimum, type Size } from "@/lib/images/sizes";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import type { LibraryChoice } from "../data";
import { SLOTS, SLOT_LABELS, type BuilderState, type Slot } from "../model";
import { strangerIn } from "./checks";
import type { Focus } from "./preview";

const CENTER: Framing = { x: 50, y: 50, zoom: 1 };
const AUTO_HELP: Record<Slot, string> = {
  cover: "Automática: la foto del primer modelo.",
  back: "Repite la foto de la portada.",
  intro: "Automática: la foto del segundo modelo.",
  index: "Automática: la foto del tercer modelo.",
};
const sizeOf = (a: { width: number | null; height: number | null } | null | undefined): Size | null => (a?.width && a.height ? { width: a.width, height: a.height } : null);

type Choice = { id: string; label: string; src: string; small: boolean };

export function StepPhotos({
  s,
  pages,
  fichas,
  ownPhotos,
  library,
  slot,
  onSlot,
  onUploaded,
  update,
  onFocus,
}: {
  s: BuilderState;
  pages: Page[];
  fichas: FichaView[];
  ownPhotos: AssetView[];
  library: LibraryChoice[];
  slot: Slot;
  onSlot: (slot: Slot) => void;
  /** Una foto recién subida: ya está en la biblioteca. */
  onUploaded: (photo: LibraryChoice) => void;
  update: (patch: Partial<BuilderState>) => void;
  onFocus: (target: Focus["target"]) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<string | null>(null);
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
    try {
      setUpload("Subiendo foto… 0 %");
      const url = await uploadImage({ file, folder: "biblioteca/foto", payload: { target: "biblioteca", kind: "portada" }, onProgress: (p) => setUpload(`Subiendo foto… ${p} %`) });
      setUpload("Preparando la foto…");
      const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 80);
      const result = await registerLibraryPhoto({ url, title: title ? title.charAt(0).toUpperCase() + title.slice(1) : undefined });
      if (!result.ok) return setUpload(result.message);
      const { assetId, title: savedTitle, ...rest } = result.photo;
      onUploaded({ ...rest, id: assetId, title: savedTitle });
      setSlot({ assetId, framing: CENTER });
      setUpload("Foto puesta en esta página. También quedó en la biblioteca.");
    } catch (error) {
      console.error(error);
      setUpload("No pudimos subir la foto. Revisa tu conexión y vuelve a intentarlo.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const isSmall = (a: AssetView) => {
    const z = sizeOf(a);
    return !z || !isLargeEnough(z, min);
  };
  const bySize = (list: Choice[]) => [...list].sort((a, b) => Number(a.small) - Number(b.small));
  const modelChoices: Choice[] = [
    ...s.items.flatMap((i) => {
      const f = fichas.find((x) => x.id === i.fichaId);
      return f?.photos.ambiente ? [{ id: f.photos.ambiente.id, label: `foto de ${f.name}`, src: f.photos.ambiente.screenUrl, small: isSmall(f.photos.ambiente) }] : [];
    }),
    ...ownPhotos.map((p, n) => ({ id: p.id, label: `foto propia ${n + 1}`, src: p.screenUrl, small: isSmall(p) })),
  ];
  // La foto de un modelo que ya no está sigue a la vista mientras esté puesta: así se entiende qué hay que cambiar.
  if (stranger?.photos.ambiente) modelChoices.unshift({ id: stranger.photos.ambiente.id, label: `foto de ${stranger.name}, que no está en el brochure`, src: stranger.photos.ambiente.screenUrl, small: isSmall(stranger.photos.ambiente) });
  const libraryChoices = bySize(library.map((p) => ({ id: p.id, label: `foto ${p.title ? `«${p.title}»` : "sin nombre"} de la biblioteca`, src: p.screenUrl, small: isSmall(p) })));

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
    <>
      <section className="card form" aria-labelledby="b-fotos">
        <h2 id="b-fotos">Fotos de las páginas</h2>
        <div className="filter" role="group" aria-label="Página a la que le eliges foto">
          {SLOTS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={slot === k}
              onClick={() => {
                onSlot(k);
                setUpload(null);
                onFocus(k);
              }}
            >
              {SLOT_LABELS[k]}
            </button>
          ))}
        </div>

        <span className="choices-label">Fotos de los modelos</span>
        <div className="choices" role="group" aria-label={`Fotos de los modelos para ${SLOT_LABELS[slot].toLowerCase()}`}>
          <button type="button" className="choice auto" aria-pressed={!current} onClick={() => setSlot(null)}>
            {slot === "back" ? "Igual a la portada" : "Automática"}
          </button>
          {modelChoices.map(renderChoice)}
        </div>
        <span className="choices-label">
          Biblioteca <Link href="/biblioteca">Abrir biblioteca</Link>
        </span>
        {libraryChoices.length > 0 && (
          <div className="choices" role="group" aria-label={`Fotos de la biblioteca para ${SLOT_LABELS[slot].toLowerCase()}`}>
            {libraryChoices.map(renderChoice)}
          </div>
        )}
        <div className="row">
          <input ref={fileInput} type="file" accept={ALLOWED_IMAGE_TYPES.join(",")} hidden onChange={(e) => onFile(e.target.files?.[0])} aria-label="Subir otra foto" />
          <button type="button" className="btn ghost" onClick={() => fileInput.current?.click()}>
            Subir otra foto
          </button>
          <span className="small" role="status" aria-live="polite">
            {upload}
          </span>
        </div>

        {stranger ? (
          <div className="notice-box small" role="status">
            <strong>{stranger.name} no está en este brochure.</strong> {SLOT_LABELS[slot]} sigue mostrando su foto. Elige otra, o Automática.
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

      <section className="card form" aria-labelledby="b-textos">
        <h2 id="b-textos">Textos</h2>
        <div className="field">
          <label htmlFor="b-corte">Fecha de corte del stock</label>
          <input
            id="b-corte"
            type="date"
            value={s.stockCutoff}
            onFocus={() => onFocus("intro")}
            onChange={(e) => {
              update({ stockCutoff: e.target.value });
              onFocus("intro");
            }}
            aria-describedby="b-corte-help"
          />
          <span className="help" id="b-corte-help">
            {s.stockCutoff ? `En la introducción dice: "Stock al ${cutoffLabel(s.stockCutoff)}."` : "Sin fecha, la introducción no dice a qué día corresponde el stock."}
          </span>
        </div>
        <label className="chk">
          <input
            type="checkbox"
            checked={s.quoteEnabled}
            onChange={(e) => {
              update({ quoteEnabled: e.target.checked });
              onFocus("quote");
            }}
          />{" "}
          Agregar una página con una cita antes de la contraportada
        </label>
        {s.quoteEnabled && (
          <>
            <div className="field">
              <label htmlFor="b-cita">Cita</label>
              <textarea
                id="b-cita"
                rows={3}
                maxLength={400}
                value={s.quoteText}
                onChange={(e) => {
                  update({ quoteText: e.target.value });
                  onFocus("quote");
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="b-autor">Autor (opcional)</label>
              <input id="b-autor" maxLength={120} value={s.quoteAuthor} onChange={(e) => update({ quoteAuthor: e.target.value })} />
            </div>
          </>
        )}
        <p className="help">
          El texto de la introducción y los datos de contacto son los mismos en todos los brochures: se cambian en <Link href="/ajustes">Ajustes</Link>.
        </p>
      </section>
    </>
  );
}

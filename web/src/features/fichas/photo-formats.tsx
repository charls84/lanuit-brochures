"use client";

/* eslint-disable @next/next/no-img-element -- miniaturas de fotos ya optimizadas en el almacenamiento */
import { useId } from "react";
import { pickPhoto, type PhotoPick } from "@/features/brochure/photos";
import type { BrochureModel } from "@/features/brochure/types";
import type { Framing } from "@/lib/db/schema";
import { CENTER, FORMATS, PHOTO_FORMATS, QUALITY_LABELS, formatSize, sizeOf, type PhotoFormat } from "@/lib/images/sizes";
import type { FichaView } from "./data";
import { PhotoGuide } from "./photo-guide";
import { PhotoButtons } from "./photo-slot";

const sourceLabel = (pick: PhotoPick) => (pick.own ? "Foto propia" : pick.from === "principal" ? "Usa la principal" : `Usa la ${FORMATS[pick.from].name.toLowerCase()}`);

/** Qué tan bien queda la foto en su recuadro, en una línea. */
export function PhotoVerdict({ pick }: { pick: Pick<PhotoPick, "quality" | "share"> }) {
  return (
    <span className="verdict">
      <span className={`chip quality ${pick.quality}`}>{QUALITY_LABELS[pick.quality]}</span>
      <span className={pick.share < 0.5 ? "warn-text" : "muted"}>Se ve el {Math.round(pick.share * 100)} % de la foto</span>
    </span>
  );
}

/**
 * Las fotos de ambiente de la ficha: la principal y la de cada formato. Al elegir un formato se abre para subir su
 * foto o ajustar el encuadre, y la página de al lado cambia para mostrarlo.
 */
export function PhotoFormats({ ficha, model, framings, selected, onSelect, onFraming }: { ficha: FichaView; model: BrochureModel; framings: Record<PhotoFormat, Framing | null>; selected: PhotoFormat; onSelect: (f: PhotoFormat) => void; onFraming: (f: PhotoFormat, framing: Framing | null) => void }) {
  const main = ficha.photos.ambiente;
  const mainSize = sizeOf(main);
  if (!main) {
    return (
      <section className="card" aria-labelledby="foto-principal">
        <h2 id="foto-principal">Foto principal</h2>
        <p className="small muted">Sube la foto de ambiente del modelo. Sale en todos los diseños; después puedes agregar una para cada formato.</p>
        <PhotoButtons fichaId={ficha.id} kind="ambiente" label="Subir foto principal" primary />
        <PhotoGuide />
      </section>
    );
  }
  return (
    <>
      <section className="card main-photo" aria-labelledby="foto-principal">
        <img src={main.screenUrl} alt={`${ficha.name}, foto principal`} />
        <div>
          <h2 id="foto-principal">Foto principal</h2>
          <p className="small muted">{mainSize && `${formatSize(mainSize)}. `}Se usa en los formatos que no tienen la suya.</p>
          <PhotoButtons fichaId={ficha.id} kind="ambiente" label="Cambiar foto" />
        </div>
      </section>

      <section className="card" aria-labelledby="fotos-formato">
        <h2 id="fotos-formato">Fotos por formato</h2>
        <ul className="formats">
          {PHOTO_FORMATS.map((format) => {
            const pick = pickPhoto(model, format);
            if (!pick) return null;
            const { name, use, min } = FORMATS[format];
            const open = selected === format;
            return (
              <li key={format} className={open ? "open" : undefined}>
                <button type="button" className="format-head" aria-expanded={open} onClick={() => onSelect(format)}>
                  <span className="format-shape photo" aria-hidden>
                    <span className={min.width > min.height ? "wide" : undefined} style={{ aspectRatio: `${min.width} / ${min.height}` }}>
                      <img src={pick.image.screenUrl} alt="" style={{ objectPosition: `${pick.framing.x}% ${pick.framing.y}%`, transform: `scale(${pick.framing.zoom})`, transformOrigin: `${pick.framing.x}% ${pick.framing.y}%` }} />
                    </span>
                  </span>
                  <span className="size-text">
                    <strong>{name}</strong>
                    <span className="small muted">
                      {use} · {sourceLabel(pick)}
                    </span>
                    <PhotoVerdict pick={pick} />
                  </span>
                </button>
                {open && <FormatControls fichaId={ficha.id} format={format} pick={pick} changed={framings[format] !== null} onFraming={(f) => onFraming(format, f)} />}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function FormatControls({ fichaId, format, pick, changed, onFraming }: { fichaId: string; format: PhotoFormat; pick: PhotoPick; changed: boolean; onFraming: (f: Framing | null) => void }) {
  const id = useId();
  const { lamp, ideal } = FORMATS[format];
  const size = sizeOf(pick.image);
  const value = pick.framing ?? CENTER;
  const slider = (key: keyof Framing, label: string, min: number, max: number, step: number) => (
    <div className="slider">
      <label htmlFor={`${id}${key}`}>{label}</label>
      <input id={`${id}${key}`} type="range" min={min} max={max} step={step} value={value[key]} onChange={(e) => onFraming({ ...value, [key]: Number(e.target.value) })} />
    </div>
  );
  return (
    <div className="format-body">
      <p className="small">
        Ideal: <strong>{formatSize(ideal)}</strong>. {lamp}
        {pick.own && size && ` Esta mide ${formatSize(size)}.`}
      </p>
      <PhotoButtons fichaId={fichaId} kind={format} label={pick.own ? "Cambiar foto" : "Subir foto para este formato"} removeLabel={pick.own ? "Quitar" : undefined} primary={!pick.own} />
      <fieldset className="framing-set">
        <legend>Encuadre</legend>
        {slider("x", "A los lados", 0, 100, 1)}
        {slider("y", "Arriba o abajo", 0, 100, 1)}
        {slider("zoom", "Acercar", 1, 2.5, 0.05)}
        {changed && (
          <button type="button" className="text-btn" onClick={() => onFraming(null)}>
            Volver al encuadre inicial
          </button>
        )}
      </fieldset>
    </div>
  );
}

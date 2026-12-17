"use client";

/* eslint-disable @next/next/no-img-element -- fotos ya optimizadas en el almacenamiento */
import Link from "next/link";
import { useState } from "react";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { formatFor, needsPhoto, orientation, pickPhoto, type PhotoPick } from "@/features/brochure/photos";
import type { FichaView } from "@/features/fichas/data";
import { PhotoButtons } from "@/features/fichas/photo-slot";
import { fullName, photosOf } from "@/features/fichas/status";
import { FORMATS, formatSize, type PhotoFormat } from "@/lib/images/sizes";
import type { BuilderState } from "../model";

export type PhotoGap = { ficha: FichaView; format: PhotoFormat; pick: PhotoPick };

/** Modelos del brochure cuya foto no queda bien en una plantilla: sale borrosa o se corta más de la mitad. */
export function photoGaps(items: BuilderState["items"], fichas: FichaView[], template: string): PhotoGap[] {
  return items.flatMap((item) => {
    const ficha = fichas.find((f) => f.id === item.fichaId);
    if (!ficha) return [];
    const photos = { ...photosOf(ficha), layout: item.layout };
    const formats: PhotoFormat[] = [...(item.featured ? (["completa"] as const) : []), formatFor(template, orientation(photos))];
    return formats.flatMap((format) => {
      const pick = pickPhoto(photos, format);
      return pick && needsPhoto(pick) ? [{ ficha, format, pick }] : [];
    });
  });
}

/** Por qué hace falta otra foto, en pocas palabras. */
const reason = (p: PhotoPick) => [p.quality === "borrosa" && "se ve borrosa", p.share < 0.5 && `solo se ve el ${Math.round(p.share * 100)} %`].filter(Boolean).join(" y ");

const FIRST = 4;

/** Alerta de fotos para la plantilla elegida, con la opción de subir ahí mismo la del formato que falta. */
export function PhotoAlert({ gaps, total, template }: { gaps: PhotoGap[]; total: number; template: TemplateKey }) {
  const [all, setAll] = useState(false);
  const name = TEMPLATES[template].name;
  if (total === 0) return null;
  if (gaps.length === 0) {
    return (
      <section className="card photo-alert ok" role="status">
        <p className="ok-text">{total === 1 ? `La foto del modelo queda bien en ${name}.` : `Las fotos de los ${total} modelos quedan bien en ${name}.`}</p>
      </section>
    );
  }
  const models = new Set(gaps.map((g) => g.ficha.id)).size;
  return (
    <section className="card photo-alert" aria-labelledby="alerta-fotos">
      <div role="status">
        <h2 id="alerta-fotos">
          A {models} {models === 1 ? "modelo le" : "modelos les"} falta una foto para {name}
        </h2>
        <p className="small">Por ahora usamos la que mejor se adapta de cada ficha. Puedes publicar así, o subir la foto en el formato que pide esta plantilla.</p>
      </div>
      <ul className="gaps">
        {(all ? gaps : gaps.slice(0, FIRST)).map(({ ficha, format, pick }) => {
          const { name: formatName, min, ideal } = FORMATS[format];
          return (
            <li key={`${ficha.id}-${format}`}>
              <span className="format-shape photo" aria-hidden>
                <span className={min.width > min.height ? "wide" : undefined} style={{ aspectRatio: `${min.width} / ${min.height}` }}>
                  <img src={pick.image.screenUrl} alt="" style={{ objectPosition: `${pick.framing.x}% ${pick.framing.y}%`, transform: `scale(${pick.framing.zoom})`, transformOrigin: `${pick.framing.x}% ${pick.framing.y}%` }} />
                </span>
              </span>
              <div className="gap-text">
                <Link href={`/fichas/${ficha.id}`} target="_blank" className="list-title">
                  {fullName(ficha)}
                </Link>
                <span className="small muted">
                  {formatName}: {reason(pick)}. Ideal {formatSize(ideal)}.
                </span>
                <PhotoButtons fichaId={ficha.id} kind={format} label="Subir foto" />
              </div>
            </li>
          );
        })}
      </ul>
      {gaps.length > FIRST && (
        <button type="button" className="text-btn" onClick={() => setAll((v) => !v)}>
          {all ? "Ver menos" : `Ver las otras ${gaps.length - FIRST}`}
        </button>
      )}
    </section>
  );
}

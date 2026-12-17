"use client";

import { useEffect, useRef, useState } from "react";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { COMBOS } from "@/features/brochure/fonts";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { buildPages } from "@/features/brochure/pages";
import type { BrochureData, BrochureModel, BrochureSettings } from "@/features/brochure/types";
import { PhotoVerdict } from "@/features/fichas/photo-formats";
import { CENTER, QUALITY_LABELS, formatSize, qualityOf, sizeOf, slotMinimum, visibleShare, type PageSlot } from "@/lib/images/sizes";
import type { LibraryPhoto } from "./data";

/** En el orden en que salen en el brochure. */
const PAGES: { key: PageSlot; label: string }[] = [
  { key: "cover", label: "Portada" },
  { key: "intro", label: "Introducción" },
  { key: "index", label: "Índice" },
  { key: "quote", label: "Cita" },
  { key: "back", label: "Contraportada" },
];

/** Modelos de muestra: sin ellos, el índice y las marcas saldrían vacíos. */
const SAMPLE: BrochureModel[] = [1, 2, 3, 4, 5].map((n) => ({
  fichaId: `muestra-${n}`, name: `Modelo ${n}`, variant: null, brand: `Marca ${((n - 1) % 3) + 1}`, brandLogo: null, category: "apliques", designer: null, body: "",
  ambient: null, framing: CENTER, dimension: null, product: null, featured: false, comingSoon: false,
}));

type Props = {
  /** Las fotos de la lista, para pasar de una a otra. */
  photos: LibraryPhoto[];
  photo: LibraryPhoto;
  settings: BrochureSettings;
  initialPage: PageSlot;
  onPhoto: (p: LibraryPhoto) => void;
  onClose: () => void;
};

/** Una foto de la biblioteca puesta en la página, en grande: se elige la página y la plantilla al lado. */
export function PhotoView({ photos, photo, settings, initialPage, onPhoto, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [slot, setSlot] = useState(initialPage);
  const [template, setTemplate] = useState<TemplateKey>("galeria");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const size = sizeOf(photo);
  const fit = (s: PageSlot) => {
    const box = slotMinimum(s, template);
    return size ? { quality: qualityOf(size, box), share: visibleShare(size, box) } : null;
  };
  const current = fit(slot);
  const at = photos.findIndex((p) => p.id === photo.id);
  const move = (step: number) => {
    const next = photos[at + step];
    if (next) onPhoto(next);
  };

  const combo = COMBOS[TEMPLATES[template].combo];
  const choice = { image: { printUrl: photo.printUrl, screenUrl: photo.screenUrl, width: photo.width, height: photo.height }, framing: CENTER };
  const data: BrochureData = {
    id: "muestra", slug: "muestra", kind: "mensual", category: "apliques", clientName: null, period: "2027-01-01", stockCutoff: null,
    template, accent: "dorado", titleFont: combo.title, textFont: combo.text, showKicker: false, showDesigner: false,
    quote: { text: "La luz es el primer material de la arquitectura.", author: "Cita de muestra" },
    settings, models: SAMPLE, cover: choice, back: choice, intro: choice, index: choice, quotePhoto: choice,
  };
  const page = buildPages(data).find((p) => p.type === slot);

  return (
    <dialog
      ref={dialog}
      className="photo-view"
      aria-labelledby="pv-titulo"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
    >
      <div className="pv-in">
        <div className="pv-stage">
          <div className="pv-page">
            <BrochureFrame b={data}>{page && <PageView page={page} b={data} mode="screen" />}</BrochureFrame>
          </div>
        </div>

        <div className="pv-side">
          <div className="pv-head">
            <div>
              <h2 id="pv-titulo">{photo.title || "Sin nombre"}</h2>
              {size && <p className="small muted">{formatSize(size)}</p>}
            </div>
            <button type="button" className="icon-btn" onClick={() => dialog.current?.close()} aria-label="Cerrar" autoFocus>
              ×
            </button>
          </div>

          <div className="pv-group">
            <span className="choices-label">Página</span>
            <div className="pv-pages" role="group" aria-label="Página">
              {PAGES.map(({ key, label }) => {
                const f = fit(key);
                return (
                  <button key={key} type="button" aria-pressed={slot === key} onClick={() => setSlot(key)}>
                    {label}
                    {f && <span className={`chip quality ${f.quality}`}>{QUALITY_LABELS[f.quality]}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pv-group">
            <span className="choices-label">Plantilla</span>
            <div className="pv-templates" role="group" aria-label="Plantilla">
              {(Object.keys(TEMPLATES) as TemplateKey[]).map((t) => (
                <button key={t} type="button" aria-pressed={template === t} onClick={() => setTemplate(t)}>
                  {TEMPLATES[t].name}
                </button>
              ))}
            </div>
          </div>

          <div className="pv-verdict" role="status">
            {current && <PhotoVerdict pick={current} />}
            <p className="help">Los textos son de muestra. El encuadre se ajusta en cada brochure.</p>
          </div>

          {photos.length > 1 && (
            <div className="pv-nav">
              <button type="button" className="btn ghost small-btn" disabled={at <= 0} onClick={() => move(-1)}>
                ← Anterior
              </button>
              <span className="small muted">
                {at + 1} de {photos.length}
              </span>
              <button type="button" className="btn ghost small-btn" disabled={at >= photos.length - 1} onClick={() => move(1)}>
                Siguiente →
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

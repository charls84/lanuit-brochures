"use client";

import { useRef } from "react";
import type { ComboKey } from "@/features/brochure/fonts";
import { COMBOS } from "@/features/brochure/fonts";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import type { PhotoPick } from "@/features/brochure/photos";
import type { BrochureModel } from "@/features/brochure/types";
import { PagePreview } from "./page-preview";
import { PhotoVerdict } from "./photo-formats";

export type Shape = "vertical" | "horizontal" | "completa";
const SHAPES: { key: Shape; label: string }[] = [
  { key: "vertical", label: "Vertical" },
  { key: "horizontal", label: "Horizontal" },
  { key: "completa", label: "Página completa" },
];

type Props = {
  model: BrochureModel;
  category: string;
  pick: PhotoPick | null;
  missing: string[];
  style: TemplateKey;
  shape: Shape;
  combo: ComboKey;
  showExtras: boolean;
  onStyle: (t: TemplateKey) => void;
  onShape: (s: Shape) => void;
  onCombo: (c: ComboKey) => void;
  onExtras: (v: boolean) => void;
};

/** La página del modelo en grande, en el estilo y la forma elegidos. Es la misma página que sale en el brochure. */
export function PageView({ model, category, pick, missing, style, shape, combo, showExtras, onStyle, onShape, onCombo, onExtras }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = { ...model, layout: shape === "completa" ? null : shape };
  const preview = (full: boolean) => <PagePreview model={shown} category={category} showExtras={showExtras} template={style} combo={combo} featured={shape === "completa"} full={full} />;
  return (
    <section className="ficha-view" aria-label="Así se ve la página">
      <div className="view-bar">
        <div className="seg" role="group" aria-label="Estilo">
          {(Object.keys(TEMPLATES) as TemplateKey[]).map((t) => (
            <button key={t} type="button" aria-pressed={style === t} onClick={() => onStyle(t)}>
              {TEMPLATES[t].name}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Forma de la página">
          {SHAPES.map((s) => (
            <button key={s.key} type="button" aria-pressed={shape === s.key} onClick={() => onShape(s.key)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Atajo con el mouse; el botón "Ver de cerca" es el acceso con teclado. */}
      <div className="view-page" onClick={() => dialog.current?.showModal()}>
        {preview(false)}
      </div>

      <div className="view-foot">
        {pick ? <PhotoVerdict pick={pick} /> : <span className="chip warn">Falta {missing.join(" y ")}</span>}
        <button type="button" className="btn ghost small-btn" onClick={() => dialog.current?.showModal()}>
          Ver de cerca
        </button>
      </div>

      <details className="view-options">
        <summary>Probar tipografía y datos</summary>
        <div className="field">
          <label htmlFor="sim-combo">Tipografía</label>
          <select id="sim-combo" value={combo} onChange={(e) => onCombo(e.target.value as ComboKey)} aria-describedby="sim-help">
            {(Object.keys(COMBOS) as ComboKey[]).map((k) => (
              <option key={k} value={k}>
                {COMBOS[k].name}: {COMBOS[k].title} + {COMBOS[k].text}
              </option>
            ))}
          </select>
        </div>
        <label className="chk small">
          <input type="checkbox" checked={showExtras} onChange={(e) => onExtras(e.target.checked)} /> Mostrar marca, tipo y diseñador
        </label>
        <span className="help" id="sim-help">
          Es solo para ver esta ficha. El diseño real se elige en cada brochure.
        </span>
      </details>

      <dialog ref={dialog} className="page-dialog close-up" aria-label={`Página de ${model.name} de cerca`} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <button type="button" className="btn" onClick={() => dialog.current?.close()} autoFocus>
          Cerrar
        </button>
        <div className="page-dialog-in">{preview(true)}</div>
      </dialog>
    </section>
  );
}

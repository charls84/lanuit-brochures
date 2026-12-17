"use client";

import { useState } from "react";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { COMBOS, TEXT_FONTS, TITLE_FONTS, comboOf, type ComboKey } from "@/features/brochure/fonts";
import { ACCENTS, TEMPLATES, type AccentKey, type TemplateKey } from "@/features/brochure/look";
import type { Page } from "@/features/brochure/pages";
import type { BrochureData } from "@/features/brochure/types";
import type { FichaView } from "@/features/fichas/data";
import type { BuilderState } from "../model";
import { MusicCard } from "./music-card";
import { PhotoAlert, photoGaps } from "./photo-alert";

export function StepDesign({ s, brochure, pages, fichas, update }: { s: BuilderState; brochure: BrochureData; pages: Page[]; fichas: FichaView[]; update: (patch: Partial<BuilderState>) => void }) {
  const combo = comboOf(s.titleFont, s.textFont);
  const [customFonts, setCustomFonts] = useState(combo === null);
  // Portada y una página de modelo: Galería y Nocturna tienen la misma portada y se distinguen por dentro.
  const inner = pages.find((p) => p.type === "model") ?? pages[1];

  function chooseTemplate(t: TemplateKey) {
    const suggested = COMBOS[TEMPLATES[t].combo];
    update({ template: t, titleFont: suggested.title, textFont: suggested.text });
    setCustomFonts(false);
  }

  return (
    <>
      <section className="card form" aria-labelledby="b-diseno">
        <h2 id="b-diseno">Diseño</h2>

        <fieldset className="field">
          <legend>Plantilla</legend>
          <div className="templates pairs">
            {(Object.keys(TEMPLATES) as TemplateKey[]).map((t) => {
              const fonts = COMBOS[TEMPLATES[t].combo];
                const gaps = photoGaps(s.items, fichas, t).length;
              const sample = t === s.template ? brochure : { ...brochure, template: t, titleFont: fonts.title, textFont: fonts.text };
              return (
                <button key={t} type="button" className="template-btn" aria-pressed={s.template === t} onClick={() => chooseTemplate(t)}>
                  <span className="template-mini" aria-hidden>
                    <BrochureFrame b={sample}>
                      <PageView page={pages[0]} b={sample} mode="screen" anchorPrefix={`t-${t}-`} />
                      <PageView page={inner} b={sample} mode="screen" anchorPrefix={`t-${t}-`} />
                    </BrochureFrame>
                  </span>
                  <strong>{TEMPLATES[t].name}</strong>
                  <span className="small muted">{TEMPLATES[t].help}</span>
                  {gaps > 0 && (
                    <span className="small warn-text">
                      {gaps} {gaps === 1 ? "foto" : "fotos"} por mejorar
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>Color del mes</legend>
          <div className="swatches">
            {(Object.keys(ACCENTS) as AccentKey[]).map((a) => (
              <button key={a} type="button" className="swatch" aria-pressed={s.accent === a} aria-label={ACCENTS[a].name} title={ACCENTS[a].name} style={{ background: ACCENTS[a].color }} onClick={() => update({ accent: a })} />
            ))}
          </div>
          <span className="help">
            {ACCENTS[s.accent as AccentKey]?.name}.{" "}
            {s.template === "color" ? "Es el color de los bloques de cada página." : s.template === "nocturna" ? "Se usa en las líneas y en el pie de página." : "Se usa en el pie de página y en los detalles."}
          </span>
        </fieldset>

        <div className="field">
          <label htmlFor="b-combo">Tipografía</label>
          <select
            id="b-combo"
            value={customFonts ? "custom" : (combo ?? "custom")}
            onChange={(e) => {
              if (e.target.value === "custom") return setCustomFonts(true);
              const c = COMBOS[e.target.value as ComboKey];
              setCustomFonts(false);
              update({ titleFont: c.title, textFont: c.text });
            }}
          >
            {(Object.keys(COMBOS) as ComboKey[]).map((k) => (
              <option key={k} value={k}>
                {COMBOS[k].name}: {COMBOS[k].title} + {COMBOS[k].text}
              </option>
            ))}
            <option value="custom">Personalizada</option>
          </select>
          <span className="help">Cada plantilla trae una sugerida. Al cambiar de plantilla, cambia también.</span>
        </div>
        {customFonts && (
          <div className="two-fields">
            <div className="field">
              <label htmlFor="b-ft">Tipografía de títulos</label>
              <select id="b-ft" value={s.titleFont} onChange={(e) => update({ titleFont: e.target.value })}>
                {Object.keys(TITLE_FONTS).map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="b-fx">Tipografía de textos</label>
              <select id="b-fx" value={s.textFont} onChange={(e) => update({ textFont: e.target.value })}>
                {Object.keys(TEXT_FONTS).map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        <fieldset className="field">
          <legend>En la página de cada modelo</legend>
          <label className="chk">
            <input type="checkbox" checked={s.showKicker} onChange={(e) => update({ showKicker: e.target.checked })} /> Mostrar la marca y el tipo sobre el nombre
          </label>
          <label className="chk">
            <input type="checkbox" checked={s.showDesigner} onChange={(e) => update({ showDesigner: e.target.checked })} /> Mostrar quién lo diseñó
          </label>
        </fieldset>
      </section>
      <PhotoAlert gaps={photoGaps(s.items, fichas, s.template)} total={s.items.length} template={s.template as TemplateKey} />
    <MusicCard value={s.music} onChange={(music) => update({ music })} />
    </>
  );
}

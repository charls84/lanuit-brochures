"use client";

import { useId } from "react";
import type { TemplateKey } from "@/features/brochure/look";
import type { Framing } from "@/lib/db/schema";

const CENTER: Framing = { x: 50, y: 50, zoom: 1 };

/**
 * Encuadre de la foto de ambiente. El general vale para todas las plantillas; Revista recorta muy distinto,
 * así que puede tener el suyo. Cuál se ajusta depende de la plantilla que se está viendo.
 */
export function FramingControls({
  general,
  revista,
  template,
  onTemplate,
  onGeneral,
  onRevista,
}: {
  general: Framing;
  revista: Framing | null;
  template: TemplateKey;
  onTemplate: (t: TemplateKey) => void;
  onGeneral: (f: Framing) => void;
  onRevista: (f: Framing | null) => void;
}) {
  const id = useId();
  const inRevista = template === "revista";
  const own = inRevista && revista !== null;
  const value = own ? revista : general;
  const change = (patch: Partial<Framing>) => (own ? onRevista({ ...revista, ...patch }) : onGeneral({ ...general, ...patch }));

  return (
    <fieldset className="card framing">
      <legend>Encuadre de la foto de ambiente</legend>
      <div className="seg" role="group" aria-label="Encuadre que se ajusta">
        <button type="button" aria-pressed={!inRevista} onClick={() => inRevista && onTemplate("galeria")}>
          General
        </button>
        <button type="button" aria-pressed={inRevista} onClick={() => onTemplate("revista")}>
          Revista
        </button>
      </div>
      {inRevista && (
        <label className="chk small">
          <input type="checkbox" checked={own} onChange={(e) => onRevista(e.target.checked ? { ...general } : null)} /> Usar otro encuadre en Revista
        </label>
      )}
      {inRevista && !own ? (
        <span className="help">Ahora usa el encuadre general. Actívalo si en Revista la lámpara queda cortada.</span>
      ) : (
        <>
          <label htmlFor={`${id}x`}>Mover a los lados</label>
          <input id={`${id}x`} type="range" min={0} max={100} step={1} value={value.x} onChange={(e) => change({ x: Number(e.target.value) })} />
          <label htmlFor={`${id}y`}>Mover arriba o abajo</label>
          <input id={`${id}y`} type="range" min={0} max={100} step={1} value={value.y} onChange={(e) => change({ y: Number(e.target.value) })} />
          <label htmlFor={`${id}z`}>Acercar</label>
          <input id={`${id}z`} type="range" min={1} max={2.5} step={0.05} value={value.zoom} onChange={(e) => change({ zoom: Number(e.target.value) })} />
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => change(CENTER)}>
              Centrar foto
            </button>
          </div>
          <span className="help">{own ? "Solo cambia las páginas de modelo en la plantilla Revista." : "Se usa en todas las páginas donde aparece esta foto."} Se guarda con Guardar ficha.</span>
        </>
      )}
    </fieldset>
  );
}

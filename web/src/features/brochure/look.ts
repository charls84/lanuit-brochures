import type { CSSProperties } from "react";
import type { ComboKey } from "./fonts";

/** Plantillas aprobadas el 26 nov 2026. Cada una trae una tipografía sugerida, que se puede cambiar. */
export const TEMPLATES = {
  galeria: { name: "Galería", help: "La de siempre: fondo claro, franja y foto junto al texto.", combo: "clasica" },
  revista: { name: "Revista", help: "Fotos hasta el borde y número de página grande.", combo: "editorial" },
  nocturna: { name: "Nocturna", help: "Fondo oscuro; el color del mes va en las líneas.", combo: "costura" },
  color: { name: "Color", help: "Un bloque del color del mes en cada página.", combo: "clasica" },
} as const satisfies Record<string, { name: string; help: string; combo: ComboKey }>;
export type TemplateKey = keyof typeof TEMPLATES;

/** Color del mes. `on` es el color del texto sobre el color; `dark` indica si el color es oscuro. */
export const ACCENTS = {
  dorado: { name: "Dorado", color: "#b8913d", on: "#241f17", dark: false },
  terracota: { name: "Terracota", color: "#a4553c", on: "#fff8f0", dark: true },
  salvia: { name: "Verde salvia", color: "#8a9a84", on: "#1f241e", dark: false },
  noche: { name: "Azul noche", color: "#2f3e5c", on: "#f4efe6", dark: true },
  borgona: { name: "Borgoña", color: "#6e2f3a", on: "#f8ece8", dark: true },
  arena: { name: "Arena", color: "#c9b294", on: "#2b2419", dark: false },
} as const;
export type AccentKey = keyof typeof ACCENTS;

export function templateOf(value: string): TemplateKey {
  return value in TEMPLATES ? (value as TemplateKey) : "galeria";
}

export function accentOf(value: string): AccentKey {
  return value in ACCENTS ? (value as AccentKey) : "dorado";
}

/** Atributos del contenedor del brochure: la plantilla y el color se aplican a todas las páginas desde aquí. */
export function lookAttributes(template: string, accent: string): { "data-template": TemplateKey; "data-dark"?: "" ; style: CSSProperties } {
  const a = ACCENTS[accentOf(accent)];
  return {
    "data-template": templateOf(template),
    ...(a.dark ? { "data-dark": "" as const } : {}),
    style: { "--acc": a.color, "--on-acc": a.on } as CSSProperties,
  };
}

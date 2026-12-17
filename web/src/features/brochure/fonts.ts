import type { CSSProperties } from "react";
import { Bodoni_Moda, Cormorant_Garamond, DM_Sans, Fraunces, Inter, Instrument_Serif, Jost, Newsreader, Playfair_Display, Source_Serif_4 } from "next/font/google";

/*
 * Tipografías del brochure: lista curada, todas gratuitas (Google Fonts, licencia abierta) y servidas por la
 * propia aplicación, así el PDF no depende de Google. Se eligen por brochure (plan §4).
 * Las de Clásica La Nuit se precargan; las demás se descargan solo si un brochure las usa.
 */
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["500"], variable: "--font-playfair" });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--font-source-serif" });
const jost = Jost({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-jost" });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: ["400"], variable: "--font-instrument", preload: false });
const bodoni = Bodoni_Moda({ subsets: ["latin"], weight: ["400"], variable: "--font-bodoni", preload: false });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["500"], variable: "--font-cormorant", preload: false });
const fraunces = Fraunces({ subsets: ["latin"], weight: ["400"], variable: "--font-fraunces", preload: false });
const newsreader = Newsreader({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--font-newsreader", preload: false });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter-text", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-dm-sans", preload: false });

export const brochureFontClasses = [playfair, sourceSerif, jost, instrument, bodoni, cormorant, fraunces, newsreader, inter, dmSans].map((f) => f.variable).join(" ");

/** Tipografías para títulos. `scale` iguala el tamaño visual (Instrument Serif se ve más pequeña, etc.). */
export const TITLE_FONTS = {
  "Playfair Display": { css: "var(--font-playfair), Georgia, serif", weight: 500, scale: 1 },
  "Instrument Serif": { css: "var(--font-instrument), Georgia, serif", weight: 400, scale: 1.2 },
  "Bodoni Moda": { css: "var(--font-bodoni), Georgia, serif", weight: 400, scale: 1.05 },
  "Cormorant Garamond": { css: "var(--font-cormorant), Georgia, serif", weight: 500, scale: 1.2 },
  Fraunces: { css: "var(--font-fraunces), Georgia, serif", weight: 400, scale: 1 },
  Jost: { css: "var(--font-jost), sans-serif", weight: 300, scale: 1.05 },
} as const;

/** Tipografías para textos. Si es sin serifa, las etiquetas usan la misma; si no, Jost. */
export const TEXT_FONTS = {
  "Source Serif 4": { css: "var(--font-source-serif), Georgia, serif", sans: false },
  Newsreader: { css: "var(--font-newsreader), Georgia, serif", sans: false },
  Inter: { css: "var(--font-inter-text), sans-serif", sans: true },
  Jost: { css: "var(--font-jost), sans-serif", sans: true },
  "DM Sans": { css: "var(--font-dm-sans), sans-serif", sans: true },
} as const;

export type TitleFont = keyof typeof TITLE_FONTS;
export type TextFont = keyof typeof TEXT_FONTS;

/** Combinaciones listas (estudio de tipografías, 26 nov 2026). */
export const COMBOS = {
  clasica: { name: "Clásica La Nuit", title: "Playfair Display", text: "Source Serif 4" },
  editorial: { name: "Editorial contemporánea", title: "Instrument Serif", text: "Inter" },
  costura: { name: "Alta costura", title: "Bodoni Moda", text: "Jost" },
  arquitectonica: { name: "Arquitectónica", title: "Jost", text: "Inter" },
} as const satisfies Record<string, { name: string; title: TitleFont; text: TextFont }>;
export type ComboKey = keyof typeof COMBOS;

/** Combinación que corresponde a un par de tipografías, o null si es personalizada. */
export function comboOf(title: string, text: string): ComboKey | null {
  return (Object.keys(COMBOS) as ComboKey[]).find((k) => COMBOS[k].title === title && COMBOS[k].text === text) ?? null;
}

/** Variables CSS de la tipografía elegida, para el contenedor del brochure. */
export function typographyStyle(title: string, text: string): CSSProperties {
  const t = TITLE_FONTS[title as TitleFont] ?? TITLE_FONTS["Playfair Display"];
  const x = TEXT_FONTS[text as TextFont] ?? TEXT_FONTS["Source Serif 4"];
  return {
    "--f-title": t.css,
    "--w-title": t.weight,
    "--s-title": t.scale,
    "--f-text": x.css,
    "--f-label": x.sans ? x.css : "var(--font-jost), 'Jost', sans-serif",
  } as CSSProperties;
}

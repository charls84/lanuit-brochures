import { Jost, Playfair_Display, Source_Serif_4 } from "next/font/google";

// Tipografía Clásica La Nuit: Playfair Display (títulos) + Source Serif 4 (textos) + Jost (etiquetas y logotipo).
// next/font las sirve desde la propia aplicación, así el PDF no depende de Google Fonts.
export const playfair = Playfair_Display({ subsets: ["latin"], weight: ["500"], variable: "--font-playfair" });
export const sourceSerif = Source_Serif_4({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--font-source-serif" });
export const jost = Jost({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-jost" });

export const brochureFontClasses = `${playfair.variable} ${sourceSerif.variable} ${jost.variable}`;

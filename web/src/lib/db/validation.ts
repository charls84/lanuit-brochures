import { z } from "zod";
import { PHOTO_FORMATS } from "../images/sizes";
import { CATEGORIES } from "./schema";

/** Palabras recomendadas para el texto de una ficha: más que esto puede no caber en la página. */
export const MAX_BODY_WORDS = 45;

export const framingSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  zoom: z.number().min(1).max(2.5),
});

export const fichaSchema = z.object({
  name: z.string().trim().min(1, "Escribe el nombre del modelo."),
  variant: z.string().trim().optional(),
  brandId: z.string().uuid(),
  designer: z.string().trim().optional(),
  category: z.enum(CATEGORIES),
  body: z.string().trim(),
  ambientAssetId: z.string().uuid().nullable(),
  ambientFraming: framingSchema,
  dimensionAssetId: z.string().uuid().nullable(),
  productAssetId: z.string().uuid().nullable(),
  inventoryCodes: z.array(z.string().trim().min(1)),
});

export type FichaInput = z.infer<typeof fichaSchema>;

/** Nombres de los tipos de luminaria, como los escribe La Nuit. */
export const CATEGORY_LABELS: Record<(typeof CATEGORIES)[number], string> = {
  apliques: "Apliques",
  piso: "Piso",
  mesa: "Mesa",
  descolgadas: "Descolgadas",
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

/** Lo que Sofía escribe en el formulario de la ficha. Las imágenes se guardan aparte, al subirlas. */
export const fichaFormSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Escribe el nombre del modelo.").max(80, "El nombre es demasiado largo."),
  variant: optionalText(60),
  brandId: z.string().uuid("Elige la marca."),
  designer: optionalText(120),
  category: z.enum(CATEGORIES, { message: "Elige el tipo de luminaria." }),
  // El límite de palabras es una recomendación (se avisa); este tope solo evita textos fuera de lugar.
  body: z.string().trim().max(1500, "El texto es demasiado largo para una página."),
  inventoryCodes: z
    .string()
    .max(2000)
    .transform((v) =>
      v
        .split(/[\n,;]+/)
        .map((c) => c.trim())
        .filter(Boolean),
    ),
  framing: framingSchema,
  /** Encuadre de cada formato (null = el de la foto principal). */
  framings: z.record(z.enum(PHOTO_FORMATS), framingSchema.nullable()),
});

export type FichaFormInput = z.input<typeof fichaFormSchema>;

/** Texto normalizado para comparar si dos fichas tienen el mismo texto. */
export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Una ficha está completa si tiene texto y foto de ambiente.
 * El dibujo de dimensiones y la foto de producto son opcionales.
 */
export function missingForBrochure(ficha: Pick<FichaInput, "body" | "ambientAssetId">): string[] {
  const missing: string[] = [];
  if (!ficha.body.trim()) missing.push("el texto");
  if (!ficha.ambientAssetId) missing.push("la foto de ambiente");
  return missing;
}

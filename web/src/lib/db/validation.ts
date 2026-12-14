import { z } from "zod";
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

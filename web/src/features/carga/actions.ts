"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrError } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { CATEGORIES } from "@/lib/db/schema";

const { brands, fichas } = schema;

/**
 * Carga inicial: crea marcas y fichas desde el paquete sacado de los brochures de Canva.
 * Se puede correr varias veces: lo que ya existe no se duplica ni se sobrescribe; solo se completan las fotos que falten.
 */

export type BrandState = { id: string; name: string; hasLogo: boolean };
export type EnsureBrandsResult = { ok: true; brands: BrandState[]; created: string[] } | { ok: false; message: string };

const brandNames = z.array(z.string().trim().min(1).max(60)).max(100);

/** Busca cada marca por nombre (sin importar mayúsculas) y crea las que falten. */
export async function ensureBrands(names: string[]): Promise<EnsureBrandsResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = brandNames.safeParse([...new Set(names)]);
  if (!parsed.success) return { ok: false, message: "La lista de marcas del paquete no es válida." };
  try {
    const database = db();
    const result: BrandState[] = [];
    const created: string[] = [];
    for (const name of parsed.data) {
      let [row] = await database.select({ id: brands.id, name: brands.name, logo: brands.logoAssetId }).from(brands).where(sql`lower(${brands.name}) = lower(${name})`).limit(1);
      if (!row) {
        [row] = await database.insert(brands).values({ name }).returning({ id: brands.id, name: brands.name, logo: brands.logoAssetId });
        created.push(name);
      }
      result.push({ id: row.id, name: row.name, hasLogo: Boolean(row.logo) });
    }
    if (created.length) refresh();
    return { ok: true, brands: result, created };
  } catch (error) {
    console.error("[carga inicial: marcas]", error);
    return { ok: false, message: "No pudimos preparar las marcas. Vuelve a intentarlo." };
  }
}

const entrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  variant: z.string().trim().max(60).nullable(),
  brandId: z.string().uuid(),
  designer: z.string().trim().max(120).nullable(),
  category: z.enum(CATEGORIES),
  body: z.string().trim().max(1500),
});

export type ImportFichaResult =
  | { ok: true; id: string; created: boolean; missing: ("ambiente" | "dibujo" | "producto")[] }
  | { ok: false; message: string };

/**
 * Crea la ficha si no existe (mismo nombre, variante y tipo). Si ya existe, no cambia su texto ni sus datos:
 * solo devuelve qué fotos le faltan, para completarlas.
 */
export async function importFicha(input: z.input<typeof entrySchema>): Promise<ImportFichaResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Los datos de esta ficha no son válidos." };
  const e = parsed.data;
  try {
    const database = db();
    const variant = e.variant || null;
    const [existing] = await database
      .select({ id: fichas.id, ambiente: fichas.ambientAssetId, dibujo: fichas.dimensionAssetId, producto: fichas.productAssetId })
      .from(fichas)
      // Misma ficha = mismo nombre, variante, tipo y marca (dos marcas pueden tener un modelo con el mismo nombre).
      .where(and(sql`lower(${fichas.name}) = lower(${e.name})`, eq(fichas.category, e.category), eq(fichas.brandId, e.brandId), variant ? sql`lower(${fichas.variant}) = lower(${variant})` : isNull(fichas.variant)))
      .limit(1);
    if (existing) {
      const missing = (["ambiente", "dibujo", "producto"] as const).filter((k) => !existing[k]);
      return { ok: true, id: existing.id, created: false, missing: [...missing] };
    }
    const [row] = await database
      .insert(fichas)
      .values({ name: e.name, variant, brandId: e.brandId, designer: e.designer || null, category: e.category, body: e.body })
      .returning({ id: fichas.id });
    return { ok: true, id: row.id, created: true, missing: ["ambiente", "dibujo", "producto"] };
  } catch (error) {
    console.error("[carga inicial: ficha]", error);
    return { ok: false, message: "No pudimos crear esta ficha." };
  }
}

/** Al terminar: que las listas de fichas y marcas muestren lo cargado. */
export async function finishImport(): Promise<void> {
  const denied = await adminOrError();
  if (denied) return;
  refresh();
}

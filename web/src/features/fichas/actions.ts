"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrError } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { processImage } from "@/lib/images/process";
import { PHOTO_KINDS, type PhotoKind } from "@/lib/images/sizes";
import { isOwnBlobUrl, putPublic, storageConfigured } from "@/lib/storage/blob";
import { fichaFormSchema, type FichaFormInput } from "@/lib/db/validation";
import { SEED_BROCHURE, SEED_FICHAS, SEED_SETTINGS } from "./seed-data";

const { brands, fichas, settings, brochures, brochureItems, assets } = schema;

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

/**
 * Carga los datos fijos de La Nuit, las marcas, las 5 fichas y el brochure de muestra.
 * Se puede correr varias veces: lo que ya existe no se duplica ni se sobrescribe.
 */
export async function loadSampleModels(): Promise<ActionResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!process.env.DATABASE_URL) {
    return { ok: false, message: "Este ambiente no tiene base de datos conectada. Hazlo desde staging." };
  }
  try {
    const database = db();
    await database.insert(settings).values({ id: 1, ...SEED_SETTINGS }).onConflictDoNothing();

    const brandIds = new Map<string, string>();
    for (const name of new Set(SEED_FICHAS.map((f) => f.brand))) {
      await database.insert(brands).values({ name }).onConflictDoNothing();
      const [row] = await database.select({ id: brands.id }).from(brands).where(eq(brands.name, name)).limit(1);
      brandIds.set(name, row.id);
    }

    const fichaIds: string[] = [];
    let created = 0;
    for (const seed of SEED_FICHAS) {
      const brandId = brandIds.get(seed.brand)!;
      const [existing] = await database
        .select({ id: fichas.id })
        .from(fichas)
        .where(and(eq(fichas.name, seed.name), eq(fichas.brandId, brandId)))
        .limit(1);
      if (existing) {
        fichaIds.push(existing.id);
        continue;
      }
      const [row] = await database
        .insert(fichas)
        .values({ name: seed.name, brandId, designer: seed.designer, category: "apliques", body: seed.body })
        .returning({ id: fichas.id });
      fichaIds.push(row.id);
      created++;
    }

    await database.insert(brochures).values(SEED_BROCHURE).onConflictDoNothing();
    const [brochure] = await database.select({ id: brochures.id }).from(brochures).where(eq(brochures.slug, SEED_BROCHURE.slug)).limit(1);
    const items = fichaIds.map((fichaId, i) => ({ brochureId: brochure.id, fichaId, position: i + 1 }));
    await database.insert(brochureItems).values(items).onConflictDoNothing();

    refresh();
    return {
      ok: true,
      message: created === 0 ? "Los 5 modelos ya estaban cargados." : `${created} ${created === 1 ? "modelo cargado" : "modelos cargados"}.`,
    };
  } catch (error) {
    console.error("[cargar modelos]", error);
    return { ok: false, message: "No pudimos cargar los modelos. Vuelve a intentarlo en unos segundos." };
  }
}

const registerSchema = z.object({
  fichaId: z.string().uuid(),
  kind: z.enum(PHOTO_KINDS as [PhotoKind, ...PhotoKind[]]),
  url: z.string().url(),
});

const COLUMN = { ambiente: "ambientAssetId", dibujo: "dimensionAssetId", producto: "productAssetId" } as const;

/**
 * Se llama después de que el navegador sube la foto original al almacenamiento.
 * Lee sus medidas, crea la versión para el PDF y la versión para el link, y la asigna a la ficha.
 */
export async function registerPhoto(input: z.input<typeof registerSchema>): Promise<ActionResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Faltan datos de la foto. Vuelve a subirla." };
  const { fichaId, kind, url } = parsed.data;

  if (!storageConfigured()) return { ok: false, message: "Este ambiente no tiene almacenamiento de archivos conectado." };
  if (!isOwnBlobUrl(url, `fichas/${fichaId}/`)) return { ok: false, message: "La foto no está en el almacenamiento de este ambiente." };

  try {
    const database = db();
    const [ficha] = await database.select({ id: fichas.id, ambient: fichas.ambientAssetId }).from(fichas).where(eq(fichas.id, fichaId)).limit(1);
    if (!ficha) return { ok: false, message: "Esa ficha ya no existe." };

    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return { ok: false, message: "No pudimos leer la foto subida. Vuelve a subirla." };
    const original = Buffer.from(await response.arrayBuffer());

    let image;
    try {
      image = await processImage(original, kind);
    } catch {
      return { ok: false, message: "No pudimos abrir esa imagen. Prueba con un archivo JPG, PNG o WebP." };
    }

    const stamp = Date.now();
    const base = `fichas/${fichaId}/${kind}-${stamp}`;
    const [printUrl, screenUrl] = await Promise.all([
      putPublic(`${base}-pdf.${image.print.ext}`, image.print.buffer, image.print.contentType),
      putPublic(`${base}-link.${image.screen.ext}`, image.screen.buffer, image.screen.contentType),
    ]);

    const [asset] = await database
      .insert(assets)
      .values({ kind, url, variants: { print: printUrl, screen: screenUrl }, width: image.width, height: image.height, bytes: image.bytes, mime: image.mime })
      .returning({ id: assets.id });

    await database
      .update(fichas)
      .set({
        [COLUMN[kind]]: asset.id,
        // Foto de ambiente nueva: el encuadre vuelve al centro.
        ...(kind === "ambiente" ? { ambientFraming: { x: 50, y: 50, zoom: 1 } } : {}),
        updatedAt: new Date(),
      })
      .where(eq(fichas.id, fichaId));

    // Portadas, contraportadas, introducciones e índices que usaban la foto anterior de este modelo pasan a la nueva (con el encuadre al centro).
    if (kind === "ambiente" && ficha.ambient) {
      const now = new Date();
      await database.batch([
        database.update(brochures).set({ coverAssetId: asset.id, coverFraming: null, updatedAt: now }).where(eq(brochures.coverAssetId, ficha.ambient)),
        database.update(brochures).set({ introAssetId: asset.id, introFraming: null, updatedAt: now }).where(eq(brochures.introAssetId, ficha.ambient)),
        database.update(brochures).set({ indexAssetId: asset.id, indexFraming: null, updatedAt: now }).where(eq(brochures.indexAssetId, ficha.ambient)),
        database.update(brochures).set({ backAssetId: asset.id, backFraming: null, updatedAt: now }).where(eq(brochures.backAssetId, ficha.ambient)),
      ]);
    }

    refresh();
    return { ok: true, message: "Foto guardada." };
  } catch (error) {
    console.error("[registrar foto]", error);
    return { ok: false, message: "No pudimos guardar la foto. Vuelve a intentarlo." };
  }
}

const removeSchema = z.object({ fichaId: z.string().uuid(), kind: z.enum(PHOTO_KINDS as [PhotoKind, ...PhotoKind[]]) });

/** Quita la foto de la ficha. El archivo se conserva en el almacenamiento. */
export async function removePhoto(input: z.input<typeof removeSchema>): Promise<ActionResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = removeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "No pudimos identificar la foto." };
  try {
    await db()
      .update(fichas)
      .set({ [COLUMN[parsed.data.kind]]: null, updatedAt: new Date() })
      .where(eq(fichas.id, parsed.data.fichaId));
    refresh();
    return { ok: true, message: "Foto quitada." };
  } catch (error) {
    console.error("[quitar foto]", error);
    return { ok: false, message: "No pudimos quitar la foto. Vuelve a intentarlo." };
  }
}

export type SaveResult = { ok: true; message: string; id: string } | { ok: false; message: string; fieldErrors?: Record<string, string> };

/** Crea o actualiza el texto, los datos y el encuadre de una ficha. Las imágenes se guardan al subirlas. */
export async function saveFicha(input: FichaFormInput): Promise<SaveResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = fichaFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { ok: false, message: "Revisa los campos marcados.", fieldErrors };
  }
  const { id, framing, ...fields } = parsed.data;

  try {
    const database = db();
    const [brand] = await database.select({ id: brands.id }).from(brands).where(eq(brands.id, fields.brandId)).limit(1);
    if (!brand) return { ok: false, message: "Esa marca ya no existe. Elige otra.", fieldErrors: { brandId: "Elige la marca." } };

    if (id) {
      const [row] = await database
        .update(fichas)
        .set({ ...fields, ambientFraming: framing, updatedAt: new Date() })
        .where(eq(fichas.id, id))
        .returning({ id: fichas.id });
      if (!row) return { ok: false, message: "Esa ficha ya no existe." };
      refresh();
      return { ok: true, message: "Ficha guardada.", id: row.id };
    }

    const [row] = await database.insert(fichas).values({ ...fields, ambientFraming: framing }).returning({ id: fichas.id });
    refresh();
    return { ok: true, message: "Ficha creada. Ahora sube sus imágenes.", id: row.id };
  } catch (error) {
    console.error("[guardar ficha]", error);
    return { ok: false, message: "No pudimos guardar la ficha. Vuelve a intentarlo." };
  }
}

/** Borra una ficha que no esté en ningún brochure. Sus imágenes se conservan en el almacenamiento. */
export async function deleteFicha(id: string): Promise<ActionResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar la ficha." };
  try {
    const database = db();
    const used = await database
      .select({ slug: brochures.slug, period: brochures.period })
      .from(brochureItems)
      .innerJoin(brochures, eq(brochureItems.brochureId, brochures.id))
      .where(eq(brochureItems.fichaId, id));
    if (used.length > 0) {
      const n = used.length;
      return { ok: false, message: `Esta ficha está en ${n} ${n === 1 ? "brochure" : "brochures"}. Quítala de ${n === 1 ? "ese brochure" : "esos brochures"} antes de borrarla.` };
    }
    await database.delete(fichas).where(eq(fichas.id, id));
    refresh();
    return { ok: true, message: "Ficha borrada." };
  } catch (error) {
    console.error("[borrar ficha]", error);
    return { ok: false, message: "No pudimos borrar la ficha. Vuelve a intentarlo." };
  }
}

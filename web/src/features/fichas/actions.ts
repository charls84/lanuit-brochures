"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrError } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { processImage } from "@/lib/images/process";
import { PHOTO_FORMATS, PHOTO_KINDS, type PhotoFormat, type PhotoKind } from "@/lib/images/sizes";
import { isOwnBlobUrl, putPublic, storageConfigured } from "@/lib/storage/blob";
import { fichaFormSchema, type FichaFormInput } from "@/lib/db/validation";

const { brands, fichas, fichaPhotos, brochures, brochureItems, assets } = schema;

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

/** Una de las tres imágenes de la ficha, o la foto de ambiente para un formato. */
const kindSchema = z.enum([...PHOTO_KINDS, ...PHOTO_FORMATS]);
const isFormat = (kind: PhotoKind | PhotoFormat): kind is PhotoFormat => (PHOTO_FORMATS as readonly string[]).includes(kind);

const registerSchema = z.object({
  fichaId: z.string().uuid(),
  kind: kindSchema,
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

  if (!storageConfigured()) return { ok: false, message: "En este momento no podemos guardar archivos. Vuelve a intentarlo más tarde." };
  if (!isOwnBlobUrl(url, `fichas/${fichaId}/`)) return { ok: false, message: "No pudimos leer la foto. Vuelve a subirla." };

  try {
    const database = db();
    const [ficha] = await database.select({ id: fichas.id, ambient: fichas.ambientAssetId }).from(fichas).where(eq(fichas.id, fichaId)).limit(1);
    if (!ficha) return { ok: false, message: "Esa ficha ya no existe." };

    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return { ok: false, message: "No pudimos leer la foto subida. Vuelve a subirla." };
    const original = Buffer.from(await response.arrayBuffer());

    let image;
    try {
      image = await processImage(original, isFormat(kind) ? "ambiente" : kind);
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
      .values({ kind: isFormat(kind) ? "ambiente" : kind, url, variants: { print: printUrl, screen: screenUrl }, width: image.width, height: image.height, bytes: image.bytes, mime: image.mime })
      .returning({ id: assets.id });

    if (isFormat(kind)) {
      await database.batch([
        database.insert(fichaPhotos).values({ fichaId, format: kind, assetId: asset.id, framing: null }).onConflictDoUpdate({ target: [fichaPhotos.fichaId, fichaPhotos.format], set: { assetId: asset.id, framing: null } }),
        database.update(fichas).set({ updatedAt: new Date() }).where(eq(fichas.id, fichaId)),
      ]);
      refresh();
      return { ok: true, message: "Foto guardada." };
    }

    await database
      .update(fichas)
      .set({
        [COLUMN[kind]]: asset.id,
        // Foto de ambiente nueva: el encuadre vuelve al centro.
        ...(kind === "ambiente" ? { ambientFraming: { x: 50, y: 50, zoom: 1 } } : {}),
        updatedAt: new Date(),
      })
      .where(eq(fichas.id, fichaId));

    // También en los formatos que usan la principal.
    if (kind === "ambiente") await database.delete(fichaPhotos).where(and(eq(fichaPhotos.fichaId, fichaId), isNull(fichaPhotos.assetId)));

    // Portadas, contraportadas, introducciones e índices que usaban la foto anterior de este modelo pasan a la nueva (con el encuadre al centro).
    if (kind === "ambiente" && ficha.ambient) {
      const now = new Date();
      await database.batch([
        database.update(brochures).set({ coverAssetId: asset.id, coverFraming: null, updatedAt: now }).where(eq(brochures.coverAssetId, ficha.ambient)),
        database.update(brochures).set({ introAssetId: asset.id, introFraming: null, updatedAt: now }).where(eq(brochures.introAssetId, ficha.ambient)),
        database.update(brochures).set({ indexAssetId: asset.id, indexFraming: null, updatedAt: now }).where(eq(brochures.indexAssetId, ficha.ambient)),
        database.update(brochures).set({ backAssetId: asset.id, backFraming: null, updatedAt: now }).where(eq(brochures.backAssetId, ficha.ambient)),
        database.update(brochures).set({ quoteAssetId: asset.id, quoteFraming: null, updatedAt: now }).where(eq(brochures.quoteAssetId, ficha.ambient)),
      ]);
    }

    refresh();
    return { ok: true, message: "Foto guardada." };
  } catch (error) {
    console.error("[registrar foto]", error);
    return { ok: false, message: "No pudimos guardar la foto. Vuelve a intentarlo." };
  }
}

const removeSchema = z.object({ fichaId: z.string().uuid(), kind: kindSchema });

/** Quita la foto de la ficha. El archivo se conserva en el almacenamiento. */
export async function removePhoto(input: z.input<typeof removeSchema>): Promise<ActionResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = removeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "No pudimos identificar la foto." };
  const { fichaId, kind } = parsed.data;
  try {
    if (isFormat(kind)) await db().delete(fichaPhotos).where(and(eq(fichaPhotos.fichaId, fichaId), eq(fichaPhotos.format, kind)));
    else await db().update(fichas).set({ [COLUMN[kind]]: null, updatedAt: new Date() }).where(eq(fichas.id, fichaId));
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
  const { id, framing, framings, ...fields } = parsed.data;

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
      const [first, ...rest] = PHOTO_FORMATS.map((format) =>
        database
          .insert(fichaPhotos)
          .values({ fichaId: id, format, framing: framings[format] })
          .onConflictDoUpdate({ target: [fichaPhotos.fichaId, fichaPhotos.format], set: { framing: framings[format] } }),
      );
      await database.batch([first, ...rest, database.delete(fichaPhotos).where(and(eq(fichaPhotos.fichaId, id), isNull(fichaPhotos.assetId), isNull(fichaPhotos.framing)))]);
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

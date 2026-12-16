"use server";

import { eq, or } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { coverLine, periodLabel } from "@/features/brochure/pages";
import { adminOrError } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { processImage } from "@/lib/images/process";
import type { PageSlot } from "@/lib/images/sizes";
import { isOwnBlobUrl, putPublic, storageConfigured } from "@/lib/storage/blob";

const { libraryPhotos, assets, brochures } = schema;

export type LibraryPhotoResult =
  | { ok: true; message: string; photo: { id: string; assetId: string; title: string | null; url: string; printUrl: string; screenUrl: string; width: number; height: number; pages: PageSlot[] } }
  | { ok: false; message: string };

const titleSchema = z.string().trim().max(80, "El nombre es demasiado largo.");
const pagesSchema = z.array(z.enum(["cover", "back", "intro", "index", "quote"])).max(5).transform((p) => [...new Set(p)]);
const registerSchema = z.object({ url: z.string().url(), title: titleSchema.optional(), pages: pagesSchema.optional() });

/** Se llama después de que el navegador sube la foto original: crea sus versiones y la agrega a la biblioteca. */
export async function registerLibraryPhoto(input: z.input<typeof registerSchema>): Promise<LibraryPhotoResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Faltan datos de la foto. Vuelve a subirla." };
  const { url, title, pages = [] } = parsed.data;
  if (!storageConfigured()) return { ok: false, message: "En este momento no podemos guardar archivos. Vuelve a intentarlo más tarde." };
  if (!isOwnBlobUrl(url, "biblioteca/")) return { ok: false, message: "No pudimos leer la foto. Vuelve a subirla." };
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return { ok: false, message: "No pudimos leer la foto subida. Vuelve a subirla." };
    let image;
    try {
      image = await processImage(Buffer.from(await response.arrayBuffer()), "portada");
    } catch {
      return { ok: false, message: "No pudimos abrir esa imagen. Prueba con un archivo JPG, PNG o WebP." };
    }
    const base = `biblioteca/foto-${Date.now()}`;
    const [printUrl, screenUrl] = await Promise.all([
      putPublic(`${base}-pdf.${image.print.ext}`, image.print.buffer, image.print.contentType),
      putPublic(`${base}-link.${image.screen.ext}`, image.screen.buffer, image.screen.contentType),
    ]);
    const database = db();
    const [asset] = await database
      .insert(assets)
      .values({ kind: "portada", url, variants: { print: printUrl, screen: screenUrl }, width: image.width, height: image.height, bytes: image.bytes, mime: image.mime })
      .returning({ id: assets.id });
    const [row] = await database.insert(libraryPhotos).values({ assetId: asset.id, title: title || null, pages }).returning({ id: libraryPhotos.id });
    refresh();
    return { ok: true, message: "Foto agregada a la biblioteca.", photo: { id: row.id, assetId: asset.id, title: title || null, url, printUrl, screenUrl, width: image.width, height: image.height, pages } };
  } catch (error) {
    console.error("[biblioteca: subir]", error);
    return { ok: false, message: "No pudimos guardar la foto. Vuelve a intentarlo." };
  }
}

export type SimpleResult = { ok: true; message: string } | { ok: false; message: string };

/** Cambia el nombre de una foto. Vacío = sin nombre. */
export async function renameLibraryPhoto(id: string, title: string): Promise<SimpleResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsedId = z.string().uuid().safeParse(id);
  const parsedTitle = titleSchema.safeParse(title);
  if (!parsedId.success) return { ok: false, message: "No pudimos identificar la foto." };
  if (!parsedTitle.success) return { ok: false, message: parsedTitle.error.issues[0].message };
  try {
    await db().update(libraryPhotos).set({ title: parsedTitle.data || null }).where(eq(libraryPhotos.id, id));
    refresh();
    return { ok: true, message: "Nombre guardado." };
  } catch (error) {
    console.error("[biblioteca: nombre]", error);
    return { ok: false, message: "No pudimos guardar el nombre. Vuelve a intentarlo." };
  }
}

/** Clasifica una foto: para qué páginas es. Puede ser para varias, o para ninguna. */
export async function classifyLibraryPhoto(id: string, pages: PageSlot[]): Promise<SimpleResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = pagesSchema.safeParse(pages);
  if (!z.string().uuid().safeParse(id).success || !parsed.success) return { ok: false, message: "No pudimos identificar la foto." };
  try {
    await db().update(libraryPhotos).set({ pages: parsed.data }).where(eq(libraryPhotos.id, id));
    refresh();
    return { ok: true, message: "Clasificación guardada." };
  } catch (error) {
    console.error("[biblioteca: clasificar]", error);
    return { ok: false, message: "No pudimos guardar la clasificación. Vuelve a intentarlo." };
  }
}

/**
 * Quita una foto de la biblioteca. No se puede si un brochure la usa hoy.
 * El archivo no se borra: las versiones ya publicadas que la usaron siguen funcionando.
 */
export async function removeLibraryPhoto(id: string): Promise<SimpleResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar la foto." };
  try {
    const database = db();
    const [photo] = await database.select().from(libraryPhotos).where(eq(libraryPhotos.id, id)).limit(1);
    if (!photo) return { ok: true, message: "La foto ya no estaba en la biblioteca." };
    const using = await database
      .select({ kind: brochures.kind, category: brochures.category, clientName: brochures.clientName, period: brochures.period })
      .from(brochures)
      .where(or(eq(brochures.coverAssetId, photo.assetId), eq(brochures.backAssetId, photo.assetId), eq(brochures.introAssetId, photo.assetId), eq(brochures.indexAssetId, photo.assetId), eq(brochures.quoteAssetId, photo.assetId)));
    if (using.length) {
      const names = using.map((b) => `${coverLine(b)} · ${periodLabel(b.period)}`).join("; ");
      return { ok: false, message: `La usa ${using.length === 1 ? "el brochure" : "los brochures"} ${names}. Cámbiala ahí antes de quitarla.` };
    }
    await database.delete(libraryPhotos).where(eq(libraryPhotos.id, id));
    refresh();
    return { ok: true, message: "Foto quitada de la biblioteca." };
  } catch (error) {
    console.error("[biblioteca: quitar]", error);
    return { ok: false, message: "No pudimos quitar la foto. Vuelve a intentarlo." };
  }
}

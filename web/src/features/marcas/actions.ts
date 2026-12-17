"use server";

import { count, eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrError } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { processImage } from "@/lib/images/process";
import { isOwnBlobUrl, putPublic, storageConfigured } from "@/lib/storage/blob";

const { brands, fichas, assets } = schema;

export type BrandResult = { ok: true; message: string; id: string } | { ok: false; message: string };

const nameSchema = z.string().trim().min(1, "Escribe el nombre de la marca.").max(60, "El nombre es demasiado largo.");

/** Agrega una marca. Si ya existe con el mismo nombre (sin importar mayúsculas), devuelve esa. */
export async function createBrand(rawName: string): Promise<BrandResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = nameSchema.safeParse(rawName);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const name = parsed.data;
  try {
    const database = db();
    const [existing] = await database.select({ id: brands.id, name: brands.name }).from(brands).where(sql`lower(${brands.name}) = lower(${name})`).limit(1);
    if (existing) return { ok: true, message: `${existing.name} ya estaba en la lista.`, id: existing.id };
    const [row] = await database.insert(brands).values({ name }).returning({ id: brands.id });
    refresh();
    return { ok: true, message: `${name} quedó en la lista de marcas.`, id: row.id };
  } catch (error) {
    console.error("[crear marca]", error);
    return { ok: false, message: "No pudimos agregar la marca. Vuelve a intentarlo." };
  }
}

/** Borra una marca que no tenga fichas. */
export async function deleteBrand(id: string): Promise<BrandResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar la marca." };
  try {
    const database = db();
    const [{ n }] = await database.select({ n: count() }).from(fichas).where(eq(fichas.brandId, id));
    if (n > 0) return { ok: false, message: `Esta marca tiene ${n} ${n === 1 ? "ficha" : "fichas"}. Cámbiales la marca o bórralas antes.` };
    await database.delete(brands).where(eq(brands.id, id));
    refresh();
    return { ok: true, message: "Marca borrada.", id };
  } catch (error) {
    console.error("[borrar marca]", error);
    return { ok: false, message: "No pudimos borrar la marca. Vuelve a intentarlo." };
  }
}

/** Marca las fichas de la marca como cambiadas, para que los PDF guardados se vuelvan a generar con el logo nuevo. */
async function touchBrandFichas(brandId: string) {
  await db().update(fichas).set({ updatedAt: new Date() }).where(eq(fichas.brandId, brandId));
}

const logoSchema = z.object({ brandId: z.string().uuid(), url: z.string().url() });

/** Se llama después de que el navegador sube el logo original: crea sus versiones y lo asigna a la marca. */
export async function registerBrandLogo(input: z.input<typeof logoSchema>): Promise<BrandResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = logoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Faltan datos del logo. Vuelve a subirlo." };
  const { brandId, url } = parsed.data;
  if (!storageConfigured()) return { ok: false, message: "En este momento no podemos guardar archivos. Vuelve a intentarlo más tarde." };
  if (!isOwnBlobUrl(url, `marcas/${brandId}/`)) return { ok: false, message: "No pudimos leer el logo. Vuelve a subirlo." };

  try {
    const database = db();
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return { ok: false, message: "No pudimos leer el logo subido. Vuelve a subirlo." };
    let image;
    try {
      image = await processImage(Buffer.from(await response.arrayBuffer()), "logo");
    } catch {
      return { ok: false, message: "No pudimos abrir esa imagen. Prueba con un archivo PNG, JPG o WebP." };
    }
    const base = `marcas/${brandId}/logo-${Date.now()}`;
    const [printUrl, screenUrl] = await Promise.all([
      putPublic(`${base}-pdf.${image.print.ext}`, image.print.buffer, image.print.contentType),
      putPublic(`${base}-link.${image.screen.ext}`, image.screen.buffer, image.screen.contentType),
    ]);
    const [asset] = await database
      .insert(assets)
      .values({ kind: "logo", url, variants: { print: printUrl, screen: screenUrl }, width: image.width, height: image.height, bytes: image.bytes, mime: image.mime })
      .returning({ id: assets.id });
    await database.update(brands).set({ logoAssetId: asset.id }).where(eq(brands.id, brandId));
    await touchBrandFichas(brandId);
    refresh();
    return { ok: true, message: "Logo guardado.", id: brandId };
  } catch (error) {
    console.error("[logo de marca]", error);
    return { ok: false, message: "No pudimos guardar el logo. Vuelve a intentarlo." };
  }
}

/** Quita el logo: la marca vuelve a mostrarse con su nombre escrito. */
export async function removeBrandLogo(brandId: string): Promise<BrandResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(brandId).success) return { ok: false, message: "No pudimos identificar la marca." };
  try {
    await db().update(brands).set({ logoAssetId: null }).where(eq(brands.id, brandId));
    await touchBrandFichas(brandId);
    refresh();
    return { ok: true, message: "Logo quitado. Se mostrará el nombre de la marca.", id: brandId };
  } catch (error) {
    console.error("[quitar logo]", error);
    return { ok: false, message: "No pudimos quitar el logo. Vuelve a intentarlo." };
  }
}

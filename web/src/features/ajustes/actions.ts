"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { TITLE_KINDS } from "@/features/brochure/texts";
import { adminOrError } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { processImage } from "@/lib/images/process";
import { isOwnBlobUrl, putPublic, storageConfigured } from "@/lib/storage/blob";

const { settings, assets } = schema;

export type SettingsResult = { ok: true; message: string } | { ok: false; message: string; field?: string };

const text = (label: string, max: number) => z.string().trim().min(1, `Escribe ${label}.`).max(max, `${label.charAt(0).toUpperCase()}${label.slice(1)} es demasiado largo.`);

/** Un título por tipo de brochure. */
const titlesSchema = (where: string, max: number) => z.record(z.enum(TITLE_KINDS), text(`todos los títulos ${where}`, max));

const settingsSchema = z.object({
  introTitle: text("el título de la introducción", 90),
  introText: text("el texto de la introducción", 500),
  tagline: text("el lema", 60),
  web: text("el sitio web", 80),
  whatsapp: text("el WhatsApp", 30),
  instagram: text("el Instagram", 40),
  availabilityNote: z.string().trim().max(160, "La nota es demasiado larga."),
  closing: z.string().trim().max(160, "La frase de cierre es demasiado larga."),
  titles: z.object({ cover: titlesSchema("de la portada", 120), index: titlesSchema("del índice", 60) }),
});
export type SettingsInput = z.input<typeof settingsSchema>;

/** Guarda los datos fijos de La Nuit. Aplican a borradores y brochures nuevos. */
export async function saveSettings(input: SettingsInput): Promise<SettingsResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue.message, field: String(issue.path[0]) };
  }
  try {
    const values = { ...parsed.data, updatedAt: new Date() };
    await db().insert(settings).values({ id: 1, ...values }).onConflictDoUpdate({ target: settings.id, set: values });
    refresh();
    return { ok: true, message: "Ajustes guardados. Los PDF de los borradores se vuelven a generar con estos datos." };
  } catch (error) {
    console.error("[ajustes]", error);
    return { ok: false, message: "No pudimos guardar los ajustes. Vuelve a intentarlo." };
  }
}

/** Logo de La Nuit para la portada y la contraportada. Se llama después de subir el original. */
export async function registerLaNuitLogo(url: string): Promise<SettingsResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().url().safeParse(url).success) return { ok: false, message: "Faltan datos del logo. Vuelve a subirlo." };
  if (!storageConfigured()) return { ok: false, message: "Este ambiente no tiene almacenamiento de archivos conectado." };
  if (!isOwnBlobUrl(url, "ajustes/")) return { ok: false, message: "El logo no está en el almacenamiento de este ambiente." };
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return { ok: false, message: "No pudimos leer el logo subido. Vuelve a subirlo." };
    let image;
    try {
      image = await processImage(Buffer.from(await response.arrayBuffer()), "logo");
    } catch {
      return { ok: false, message: "No pudimos abrir esa imagen. Prueba con un archivo PNG, JPG o WebP." };
    }
    const base = `ajustes/logo-${Date.now()}`;
    const [printUrl, screenUrl] = await Promise.all([
      putPublic(`${base}-pdf.${image.print.ext}`, image.print.buffer, image.print.contentType),
      putPublic(`${base}-link.${image.screen.ext}`, image.screen.buffer, image.screen.contentType),
    ]);
    const database = db();
    const [asset] = await database
      .insert(assets)
      .values({ kind: "logo", url, variants: { print: printUrl, screen: screenUrl }, width: image.width, height: image.height, bytes: image.bytes, mime: image.mime })
      .returning({ id: assets.id });
    await database
      .insert(settings)
      .values({ id: 1, logoAssetId: asset.id })
      .onConflictDoUpdate({ target: settings.id, set: { logoAssetId: asset.id, updatedAt: new Date() } });
    refresh();
    return { ok: true, message: "Logo guardado." };
  } catch (error) {
    console.error("[logo La Nuit]", error);
    return { ok: false, message: "No pudimos guardar el logo. Vuelve a intentarlo." };
  }
}

/** Quita el logo subido: los brochures vuelven al logo oficial. */
export async function removeLaNuitLogo(): Promise<SettingsResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  try {
    await db().update(settings).set({ logoAssetId: null, updatedAt: new Date() });
    refresh();
    return { ok: true, message: "Listo: los brochures usan el logo oficial." };
  } catch (error) {
    console.error("[quitar logo La Nuit]", error);
    return { ok: false, message: "No pudimos quitar el logo. Vuelve a intentarlo." };
  }
}

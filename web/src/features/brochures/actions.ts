"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, inArray, like, max } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { getBrochure } from "@/features/brochure/data";
import { adminOrError, requireAdmin } from "@/lib/auth/session";
import { monthName, nextPeriod } from "@/features/brochure/pages";
import { db, schema } from "@/lib/db/client";
import { CATEGORIES } from "@/lib/db/schema";
import { missingForBrochure } from "@/lib/db/validation";
import { processImage } from "@/lib/images/process";
import { isOwnBlobUrl, putPublic, storageConfigured } from "@/lib/storage/blob";
import { builderSchema, slugify, type BuilderState } from "./model";

const { brochures, brochureItems, brochureVersions, fichas, assets } = schema;

export type BrochureResult = { ok: true; message: string; id: string } | { ok: false; message: string };

const periodSchema = z.string().regex(/^\d{4}-\d{2}-01$/, "Elige el mes del brochure.");

const createSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("mensual"), category: z.enum(CATEGORIES), period: periodSchema }),
  z.object({ kind: z.literal("demanda"), clientName: z.string().trim().min(1, "Escribe el nombre del cliente o proyecto.").max(80), period: periodSchema }),
]);

/** Dirección del link: "stock-apliques-enero-2027" o "constructora-abc-enero-2027". Si ya existe, agrega -2, -3… */
async function uniqueSlug(base: string): Promise<string> {
  const taken = new Set((await db().select({ slug: brochures.slug }).from(brochures).where(like(brochures.slug, `${base}%`))).map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/**
 * Los brochures para un cliente llevan un final al azar: así el link no se puede adivinar
 * con el nombre del cliente y el mes.
 */
function slugBase(b: { kind: "mensual" | "demanda"; category: string; clientName: string | null; period: string }) {
  const month = `${monthName(b.period)}-${b.period.slice(0, 4)}`;
  if (b.kind === "mensual") return slugify(`stock ${b.category} ${month}`);
  return `${slugify(`${b.clientName} ${month}`)}-${randomBytes(3).toString("hex")}`;
}

/** Crea un borrador vacío. La fecha de corte arranca en el primer día del mes. */
export async function createBrochure(input: z.input<typeof createSchema>): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const data = parsed.data;
  const fields =
    data.kind === "mensual"
      ? { kind: data.kind, category: data.category, clientName: null, period: data.period }
      : { kind: data.kind, category: "seleccion", clientName: data.clientName, period: data.period };
  try {
    const slug = await uniqueSlug(slugBase(fields));
    const [row] = await db().insert(brochures).values({ ...fields, slug, stockCutoff: data.period }).returning({ id: brochures.id });
    refresh();
    return { ok: true, message: "Borrador creado.", id: row.id };
  } catch (error) {
    console.error("[crear brochure]", error);
    return { ok: false, message: "No pudimos crear el brochure. Vuelve a intentarlo." };
  }
}

/** Guarda modelos, orden, fotos de las páginas y diseño, todo junto. */
export async function saveBrochure(id: string, input: BuilderState): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  const parsed = builderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const s = parsed.data;
  if (s.quoteEnabled && !s.quoteText) return { ok: false, message: "Escribe la cita, o desmarca la página de cita." };

  try {
    const database = db();
    const [b] = await database.select({ id: brochures.id, status: brochures.status }).from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    if (b.status === "publicado") return { ok: false, message: "Este brochure está publicado. Pulsa Hacer cambios para editarlo." };

    // Solo fichas completas (texto y foto de ambiente) pueden entrar.
    const ids = s.items.map((i) => i.fichaId);
    const rows = ids.length ? await database.select({ id: fichas.id, name: fichas.name, body: fichas.body, ambientAssetId: fichas.ambientAssetId }).from(fichas).where(inArray(fichas.id, ids)) : [];
    if (rows.length !== ids.length) return { ok: false, message: "Uno de los modelos ya no existe. Recarga la página." };
    const incomplete = rows.filter((r) => missingForBrochure(r).length > 0).map((r) => r.name);
    if (incomplete.length) {
      const many = incomplete.length > 1;
      return { ok: false, message: `Completa ${many ? "las fichas" : "la ficha"} de ${incomplete.join(", ")} o quíta${many ? "las" : "la"} del brochure para guardar.` };
    }

    await database.batch([
      database.delete(brochureItems).where(eq(brochureItems.brochureId, id)),
      ...(s.items.length
        ? [database.insert(brochureItems).values(s.items.map((item, i) => ({ brochureId: id, fichaId: item.fichaId, position: i + 1, featured: item.featured, comingSoon: item.comingSoon })))]
        : []),
      database
        .update(brochures)
        .set({
          coverAssetId: s.cover?.assetId ?? null,
          coverFraming: s.cover?.framing ?? null,
          introAssetId: s.intro?.assetId ?? null,
          introFraming: s.intro?.framing ?? null,
          indexAssetId: s.index?.assetId ?? null,
          indexFraming: s.index?.framing ?? null,
          backAssetId: s.back?.assetId ?? null,
          backFraming: s.back?.framing ?? null,
          stockCutoff: s.stockCutoff || null,
          template: s.template,
          accent: s.accent,
          titleFont: s.titleFont,
          textFont: s.textFont,
          showKicker: s.showKicker,
          showDesigner: s.showDesigner,
          quoteEnabled: s.quoteEnabled,
          quoteText: s.quoteText || null,
          quoteAuthor: s.quoteAuthor || null,
          updatedAt: new Date(),
        })
        .where(eq(brochures.id, id)),
    ]);
    refresh();
    return { ok: true, message: "Borrador guardado.", id };
  } catch (error) {
    console.error("[guardar brochure]", error);
    return { ok: false, message: "No pudimos guardar el borrador. Vuelve a intentarlo." };
  }
}

/** Copia un brochure mensual para el mes siguiente: mismos modelos, orden y diseño. Queda como borrador. */
export async function duplicateBrochure(id: string): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const database = db();
    const [b] = await database.select().from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    const items = await database.select().from(brochureItems).where(eq(brochureItems.brochureId, id));
    const period = nextPeriod(b.period);
    const copy = { kind: b.kind, category: b.category, clientName: b.clientName, period };
    const slug = await uniqueSlug(slugBase(copy));
    // El brochure y sus modelos se crean juntos: si algo falla, no queda un borrador vacío.
    const row = { id: randomUUID() };
    const insertBrochure = database
      .insert(brochures)
      .values({
        id: row.id,
        ...copy,
        slug,
        stockCutoff: period,
        template: b.template,
        accent: b.accent,
        titleFont: b.titleFont,
        textFont: b.textFont,
        showKicker: b.showKicker,
        showDesigner: b.showDesigner,
        quoteEnabled: b.quoteEnabled,
        quoteText: b.quoteText,
        quoteAuthor: b.quoteAuthor,
        coverAssetId: b.coverAssetId,
        coverFraming: b.coverFraming,
        introAssetId: b.introAssetId,
        introFraming: b.introFraming,
        indexAssetId: b.indexAssetId,
        indexFraming: b.indexFraming,
        backAssetId: b.backAssetId,
        backFraming: b.backFraming,
      });
    if (items.length) {
      await database.batch([
        insertBrochure,
        database.insert(brochureItems).values(items.map((i) => ({ brochureId: row.id, fichaId: i.fichaId, position: i.position, featured: i.featured, comingSoon: i.comingSoon }))),
      ]);
    } else {
      await insertBrochure;
    }
    refresh();
    return { ok: true, message: `Borrador de ${monthName(period).toLowerCase()} creado.`, id: row.id };
  } catch (error) {
    console.error("[duplicar brochure]", error);
    return { ok: false, message: "No pudimos duplicar el brochure. Vuelve a intentarlo." };
  }
}

/** Borra un borrador. Los brochures publicados no se borran. */
export async function deleteBrochure(id: string): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const database = db();
    const [b] = await database.select({ status: brochures.status }).from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    const [published] = await database.select({ id: brochureVersions.id }).from(brochureVersions).where(eq(brochureVersions.brochureId, id)).limit(1);
    if (published) return { ok: false, message: "Un brochure publicado no se puede borrar: su link ya se compartió." };
    await database.delete(brochures).where(eq(brochures.id, id));
    refresh();
    return { ok: true, message: "Borrador borrado.", id };
  } catch (error) {
    console.error("[borrar brochure]", error);
    return { ok: false, message: "No pudimos borrar el borrador. Vuelve a intentarlo." };
  }
}

export type SlotPhotoResult =
  | { ok: true; message: string; asset: { id: string; url: string; printUrl: string; screenUrl: string; width: number; height: number } }
  | { ok: false; message: string };

const slotPhotoSchema = z.object({ brochureId: z.string().uuid(), url: z.string().url() });

/** Foto propia para portada, introducción o índice: crea sus versiones. Se asigna a la página al guardar el borrador. */
export async function registerSlotPhoto(input: z.input<typeof slotPhotoSchema>): Promise<SlotPhotoResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  const parsed = slotPhotoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Faltan datos de la foto. Vuelve a subirla." };
  const { brochureId, url } = parsed.data;
  if (!storageConfigured()) return { ok: false, message: "Este ambiente no tiene almacenamiento de archivos conectado." };
  if (!isOwnBlobUrl(url, `brochures/${brochureId}/`)) return { ok: false, message: "La foto no está en el almacenamiento de este ambiente." };
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return { ok: false, message: "No pudimos leer la foto subida. Vuelve a subirla." };
    let image;
    try {
      image = await processImage(Buffer.from(await response.arrayBuffer()), "portada");
    } catch {
      return { ok: false, message: "No pudimos abrir esa imagen. Prueba con un archivo JPG, PNG o WebP." };
    }
    const base = `brochures/${brochureId}/portada-${Date.now()}`;
    const [printUrl, screenUrl] = await Promise.all([
      putPublic(`${base}-pdf.${image.print.ext}`, image.print.buffer, image.print.contentType),
      putPublic(`${base}-link.${image.screen.ext}`, image.screen.buffer, image.screen.contentType),
    ]);
    const [asset] = await db()
      .insert(assets)
      .values({ kind: "portada", url, variants: { print: printUrl, screen: screenUrl }, width: image.width, height: image.height, bytes: image.bytes, mime: image.mime })
      .returning({ id: assets.id });
    return { ok: true, message: "Foto lista. Guarda el borrador para usarla.", asset: { id: asset.id, url, printUrl, screenUrl, width: image.width, height: image.height } };
  } catch (error) {
    console.error("[foto de página]", error);
    return { ok: false, message: "No pudimos guardar la foto. Vuelve a intentarlo." };
  }
}

export type PublishResult = { ok: true; message: string; version: number } | { ok: false; message: string };

/**
 * Publica el brochure: guarda una copia completa como versión nueva y bloquea el borrador.
 * El PDF de la versión se genera aparte (la ruta del PDF tiene Chromium); el armado lo pide al terminar.
 */
export async function publishBrochure(id: string): Promise<PublishResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const database = db();
    const [b] = await database.select().from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    if (b.status === "publicado") return { ok: false, message: "Este brochure ya está publicado." };

    const items = await database.select({ fichaId: brochureItems.fichaId }).from(brochureItems).where(eq(brochureItems.brochureId, id));
    if (items.length === 0) return { ok: false, message: "Elige al menos un modelo antes de publicar." };
    const rows = await database.select({ name: fichas.name, body: fichas.body, ambientAssetId: fichas.ambientAssetId }).from(fichas).where(inArray(fichas.id, items.map((i) => i.fichaId)));
    const incomplete = rows.filter((r) => missingForBrochure(r).length > 0).map((r) => r.name);
    if (incomplete.length) return { ok: false, message: `Completa o quita ${incomplete.length > 1 ? "las fichas" : "la ficha"} de ${incomplete.join(", ")} antes de publicar.` };

    const data = await getBrochure(b.slug);
    if (!data) return { ok: false, message: "No pudimos leer el brochure. Recarga la página." };

    const [{ last }] = await database.select({ last: max(brochureVersions.version) }).from(brochureVersions).where(eq(brochureVersions.brochureId, id));
    const version = (last ?? 0) + 1;
    const session = await requireAdmin();
    await database.batch([
      database.insert(brochureVersions).values({ brochureId: id, version, snapshot: data, publishedBy: session.email }),
      database.update(brochures).set({ status: "publicado", publishedAt: new Date() }).where(eq(brochures.id, id)),
    ]);
    refresh();
    return { ok: true, message: version === 1 ? "Publicado. El link ya muestra este brochure." : `Publicado. El link ya muestra la versión ${version}.`, version };
  } catch (error) {
    console.error("[publicar brochure]", error);
    return { ok: false, message: "No pudimos publicar el brochure. Vuelve a intentarlo." };
  }
}

/** Abre un borrador sobre un brochure publicado. El link sigue mostrando la versión publicada hasta publicar de nuevo. */
export async function startChanges(id: string): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const [row] = await db()
      .update(brochures)
      .set({ status: "borrador", updatedAt: new Date() })
      .where(and(eq(brochures.id, id), eq(brochures.status, "publicado")))
      .returning({ id: brochures.id });
    if (!row) return { ok: false, message: "Este brochure no está publicado." };
    refresh();
    return { ok: true, message: "Ya puedes hacer cambios. El link sigue mostrando lo publicado hasta que publiques de nuevo.", id };
  } catch (error) {
    console.error("[hacer cambios]", error);
    return { ok: false, message: "No pudimos abrir el borrador. Vuelve a intentarlo." };
  }
}

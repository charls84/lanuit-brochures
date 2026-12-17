"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, like, max, or, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { getBrochure } from "@/features/brochure/data";
import { adminOrError, requireAdmin } from "@/lib/auth/session";
import { trackOf } from "@/features/brochure/music";
import { coverLine, joinTypes, monthName, nextPeriod, typesOf, withMonth } from "@/features/brochure/pages";
import { carryOver, overridesOf } from "@/features/brochure/texts";
import type { BrochureData, PhotoChoice } from "@/features/brochure/types";
import { db, schema } from "@/lib/db/client";
import { CATEGORIES } from "@/lib/db/schema";
import { missingForBrochure } from "@/lib/db/validation";
import { builderSchema, slugify, type BrochureOption, type BuilderState } from "./model";
import { isAutoLabel, listOptions, nextLabel, type BrochureFields } from "./options";

const { brochures, brochureItems, brochureVersions, fichas, assets } = schema;

/** Los brochures que ya hay para el mismo tipo (o cliente) y mes. */
export type ExistingBrochures = { title: string; options: BrochureOption[] };
export type BrochureResult = { ok: true; message: string; id: string } | { ok: false; message: string; existing?: ExistingBrochures };

/** Primer día del mes, o null si el brochure va sin fecha. */
const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, "Elige el mes del brochure.").nullable();
/** Uno o varios tipos: "apliques" o "apliques+mesa". */
const typesSchema = z.string().refine((v) => typesOf(v).length > 0 && joinTypes(typesOf(v)) === v, "Elige al menos un tipo de luminaria.");

const createSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("mensual"), category: typesSchema, period: periodSchema }),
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
function slugBase(b: { kind: "mensual" | "demanda"; category: string; clientName: string | null; period: string | null }) {
  const month = b.period ? `${monthName(b.period)}-${b.period.slice(0, 4)}` : "";
  const types = typesOf(b.category);
  if (b.kind === "mensual") return slugify(`stock ${types.length === CATEGORIES.length ? "iluminacion" : types.join(" ")} ${month}`);
  return `${slugify(`${b.clientName} ${month}`)}-${randomBytes(3).toString("hex")}`;
}

/** Los que ya hay del mismo tipo (o cliente) y mes, para no repetir sin querer. */
async function findSame(f: BrochureFields): Promise<ExistingBrochures | null> {
  const options = await listOptions(f);
  return options.length ? { title: withMonth(coverLine(f), f.period), options } : null;
}

/** Crea un borrador vacío. La fecha de corte arranca en el primer día del mes. Si ya hay uno igual, avisa antes (salvo `force`). */
export async function createBrochure(input: z.input<typeof createSchema>, force = false): Promise<BrochureResult> {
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
    const same = force ? null : await findSame(fields);
    if (same) return { ok: false, message: "Ya existe un brochure igual.", existing: same };
    const slug = await uniqueSlug(slugBase(fields));
    const [row] = await db().insert(brochures).values({ ...fields, slug, label: await nextLabel(fields), stockCutoff: data.period }).returning({ id: brochures.id });
    refresh();
    return { ok: true, message: "Borrador creado.", id: row.id };
  } catch (error) {
    console.error("[crear brochure]", error);
    return { ok: false, message: "No pudimos crear el brochure. Vuelve a intentarlo." };
  }
}

export type SaveResult = { ok: true; updatedAt: string } | { ok: false; message: string; conflict?: boolean };

/**
 * Guarda modelos, orden, fotos de las páginas y diseño, todo junto. Lo llama el guardado automático.
 * `base` es el último guardado que conoce la pantalla: si otro guardado llegó en medio (otra pestaña), no lo pisa.
 * Una ficha incompleta no impide guardar; impide publicar.
 */
export async function saveBrochure(id: string, input: BuilderState, base: string, options: { refresh?: boolean } = {}): Promise<SaveResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  const parsed = builderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const s = parsed.data;

  try {
    const database = db();
    const [b] = await database.select({ status: brochures.status, updatedAt: brochures.updatedAt }).from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    if (b.status === "publicado") return { ok: false, message: "Este brochure se publicó desde otra pestaña. Recarga la página.", conflict: true };
    if (b.updatedAt.toISOString() !== base) return { ok: false, message: "Este brochure cambió en otra pestaña. Recarga para ver lo último.", conflict: true };

    const ids = s.items.map((i) => i.fichaId);
    const rows = ids.length ? await database.select({ id: fichas.id }).from(fichas).where(inArray(fichas.id, ids)) : [];
    if (rows.length !== ids.length) return { ok: false, message: "Uno de los modelos ya no existe. Recarga la página.", conflict: true };

    const now = new Date();
    await database.batch([
      database.delete(brochureItems).where(eq(brochureItems.brochureId, id)),
      ...(s.items.length
        ? [database.insert(brochureItems).values(s.items.map((item, i) => ({ brochureId: id, fichaId: item.fichaId, position: i + 1, featured: item.featured, comingSoon: item.comingSoon, layout: item.layout })))]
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
          quoteAssetId: s.quote?.assetId ?? null,
          quoteFraming: s.quote?.framing ?? null,
          texts: Object.keys(s.texts).length ? s.texts : null,
          stockCutoff: s.stockCutoff || null,
          template: s.template,
          accent: s.accent,
          titleFont: s.titleFont,
          textFont: s.textFont,
          showKicker: s.showKicker,
          showDesigner: s.showDesigner,
          music: s.music,
          quoteEnabled: s.quoteEnabled,
          quoteText: s.quoteText || null,
          quoteAuthor: s.quoteAuthor || null,
          updatedAt: now,
        })
        .where(eq(brochures.id, id)),
    ]);
    // Mientras se edita no hace falta recargar la pantalla; al salir sí, para que la siguiente muestre lo último.
    if (options.refresh) refresh();
    return { ok: true, updatedAt: now.toISOString() };
  } catch (error) {
    console.error("[guardar brochure]", error);
    return { ok: false, message: "No pudimos guardar el borrador. Vuelve a intentarlo." };
  }
}

const duplicateSchema = z.object({ clientName: z.string().trim().min(1, "Escribe el nombre del cliente o proyecto.").max(80).optional(), period: periodSchema.optional() });

/**
 * Copia un brochure con sus modelos, orden y diseño en un borrador. Uno mensual pasa al mes siguiente;
 * en uno de cliente se eligen el cliente y el mes.
 */
export async function duplicateBrochure(id: string, input: z.input<typeof duplicateSchema> = {}, force = false): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const database = db();
    const [b] = await database.select().from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    const parsed = duplicateSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
    const items = await database.select().from(brochureItems).where(eq(brochureItems.brochureId, id));
    const period = parsed.data.period !== undefined ? parsed.data.period : b.period && nextPeriod(b.period);
    const copy = { kind: b.kind, category: b.category, clientName: b.kind === "demanda" ? (parsed.data.clientName ?? b.clientName) : null, period };
    // Copiar para el mismo mes es pedir otra opción: no hace falta avisar.
    const sameMonth = copy.period === b.period && copy.clientName?.toLowerCase() === b.clientName?.toLowerCase();
    const same = force || sameMonth ? null : await findSame(copy);
    if (same) return { ok: false, message: "Ya existe un brochure igual.", existing: same };
    const slug = await uniqueSlug(slugBase(copy));
    // El brochure y sus modelos se crean juntos: si algo falla, no queda un borrador vacío.
    const row = { id: randomUUID() };
    const insertBrochure = database
      .insert(brochures)
      .values({
        id: row.id,
        ...copy,
        slug,
        label: await nextLabel(copy),
        stockCutoff: period,
        template: b.template,
        accent: b.accent,
        titleFont: b.titleFont,
        textFont: b.textFont,
        showKicker: b.showKicker,
        showDesigner: b.showDesigner,
        music: b.music,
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
        quoteAssetId: b.quoteAssetId,
        quoteFraming: b.quoteFraming,
        texts: carryOver(b.texts, b, copy),
      });
    if (items.length) {
      await database.batch([
        insertBrochure,
        database.insert(brochureItems).values(items.map((i) => ({ brochureId: row.id, fichaId: i.fichaId, position: i.position, featured: i.featured, comingSoon: i.comingSoon, layout: i.layout }))),
      ]);
    } else {
      await insertBrochure;
    }
    refresh();
    return { ok: true, message: period ? `Borrador de ${monthName(period).toLowerCase()} creado.` : "Copia creada.", id: row.id };
  } catch (error) {
    console.error("[duplicar brochure]", error);
    return { ok: false, message: "No pudimos duplicar el brochure. Vuelve a intentarlo." };
  }
}

/** Borra un borrador o un brochure retirado. Uno publicado primero se retira: su link ya se compartió. */
export async function deleteBrochure(id: string): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const database = db();
    const [b] = await database.select({ retiredAt: brochures.retiredAt }).from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    const [published] = await database.select({ id: brochureVersions.id }).from(brochureVersions).where(eq(brochureVersions.brochureId, id)).limit(1);
    if (published && !b.retiredAt) return { ok: false, message: "Para borrar un brochure publicado, primero retíralo." };
    await database.delete(brochures).where(eq(brochures.id, id));
    refresh();
    return { ok: true, message: "Brochure borrado.", id };
  } catch (error) {
    console.error("[borrar brochure]", error);
    return { ok: false, message: "No pudimos borrar el borrador. Vuelve a intentarlo." };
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
      database.update(brochures).set({ status: "publicado", publishedAt: new Date(), retiredAt: null }).where(eq(brochures.id, id)),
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

/** Busca la imagen guardada detrás de una foto congelada en una versión publicada. */
async function assetIdOf(choice: PhotoChoice | undefined): Promise<string | null> {
  if (!choice) return null;
  const url = choice.image.printUrl;
  const [row] = await db().select({ id: assets.id }).from(assets).where(or(eq(assets.url, url), sql`${assets.variants}->>'print' = ${url}`)).limit(1);
  return row?.id ?? null;
}

/** Descarta lo que se cambió después de publicar: el borrador vuelve a ser la versión que ven los clientes. */
export async function discardChanges(id: string): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const database = db();
    const [b] = await database.select().from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    const [version] = await database.select().from(brochureVersions).where(eq(brochureVersions.brochureId, id)).orderBy(desc(brochureVersions.version)).limit(1);
    if (!version || b.retiredAt) return { ok: false, message: "Este brochure no tiene una versión publicada a la que volver." };
    if (b.status === "publicado") return { ok: true, message: "No había cambios.", id };
    const v = version.snapshot as BrochureData;
    const [cover, back, intro, index, quote] = await Promise.all([assetIdOf(v.cover), assetIdOf(v.back), assetIdOf(v.intro), assetIdOf(v.index), assetIdOf(v.quotePhoto)]);
    // Una ficha borrada después de publicar no puede volver al borrador; la versión publicada la conserva.
    const ids = v.models.map((m) => m.fichaId);
    const alive = new Set((ids.length ? await database.select({ id: fichas.id }).from(fichas).where(inArray(fichas.id, ids)) : []).map((r) => r.id));
    const models = v.models.filter((m) => alive.has(m.fichaId));
    await database.batch([
      database.delete(brochureItems).where(eq(brochureItems.brochureId, id)),
      ...(models.length ? [database.insert(brochureItems).values(models.map((m, i) => ({ brochureId: id, fichaId: m.fichaId, position: i + 1, featured: m.featured, comingSoon: m.comingSoon, layout: m.layout ?? null })))] : []),
      database
        .update(brochures)
        .set({
          status: "publicado",
          clientName: v.clientName,
          category: v.category,
          period: v.period,
          texts: overridesOf(v),
          stockCutoff: v.stockCutoff,
          template: v.template,
          accent: v.accent,
          titleFont: v.titleFont,
          textFont: v.textFont,
          showKicker: v.showKicker,
          showDesigner: v.showDesigner,
          music: trackOf(v.music),
          quoteEnabled: v.quote !== null,
          quoteText: v.quote?.text ?? null,
          quoteAuthor: v.quote?.author ?? null,
          coverAssetId: cover,
          coverFraming: cover ? (v.cover?.framing ?? null) : null,
          backAssetId: back,
          backFraming: back ? (v.back?.framing ?? null) : null,
          introAssetId: intro,
          introFraming: intro ? (v.intro?.framing ?? null) : null,
          quoteAssetId: quote,
          quoteFraming: quote ? (v.quotePhoto?.framing ?? null) : null,
          indexAssetId: index,
          indexFraming: index ? (v.index?.framing ?? null) : null,
          updatedAt: new Date(),
        })
        .where(eq(brochures.id, id)),
    ]);
    refresh();
    return { ok: true, message: `Cambios descartados. El brochure quedó como la versión ${version.version}.`, id };
  } catch (error) {
    console.error("[descartar cambios]", error);
    return { ok: false, message: "No pudimos descartar los cambios. Vuelve a intentarlo." };
  }
}

/** Retira un brochure publicado: el link y el PDF dejan de estar disponibles. Queda como borrador y se puede publicar otra vez. */
export async function retireBrochure(id: string): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  try {
    const now = new Date();
    const [row] = await db().update(brochures).set({ status: "borrador", retiredAt: now, updatedAt: now }).where(eq(brochures.id, id)).returning({ id: brochures.id });
    if (!row) return { ok: false, message: "Ese brochure ya no existe." };
    refresh();
    return { ok: true, message: "Brochure retirado. El link ya no lo muestra.", id };
  } catch (error) {
    console.error("[retirar brochure]", error);
    return { ok: false, message: "No pudimos retirar el brochure. Vuelve a intentarlo." };
  }
}

const infoSchema = z.object({ label: z.string().trim().max(40, "El nombre de la opción es demasiado largo."), clientName: z.string().trim().min(1, "Escribe el nombre del cliente o proyecto.").max(80).optional(), category: typesSchema.optional(), period: periodSchema });

/**
 * Corrige el cliente, los tipos o el mes de un borrador. Si nunca se publicó, su link se ajusta al dato nuevo;
 * si ya se compartió, el link se conserva para no romperlo.
 */
export async function updateBrochureInfo(id: string, input: z.input<typeof infoSchema>): Promise<BrochureResult> {
  const denied = await adminOrError();
  if (denied) return denied;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "No pudimos identificar el brochure." };
  const parsed = infoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  try {
    const database = db();
    const [b] = await database.select().from(brochures).where(eq(brochures.id, id)).limit(1);
    if (!b) return { ok: false, message: "Ese brochure ya no existe." };
    if (b.status === "publicado") return { ok: false, message: "Pulsa Hacer cambios para corregir los datos." };
    const { period } = parsed.data;
    const clientName = b.kind === "demanda" ? (parsed.data.clientName ?? b.clientName) : null;
    const category = b.kind === "mensual" ? (parsed.data.category ?? b.category) : b.category;
    const moved = period !== b.period || clientName !== b.clientName || category !== b.category;
    // Al pasar a otro mes, un nombre puesto por la plataforma ("Opción 2") se vuelve a calcular.
    const typed = parsed.data.label || null;
    const label = moved && isAutoLabel(typed) ? await nextLabel({ kind: b.kind, category, clientName, period }, id) : typed;
    if (!moved && label === b.label) return { ok: true, message: "Los datos ya estaban así.", id };
    const [published] = await database.select({ id: brochureVersions.id }).from(brochureVersions).where(eq(brochureVersions.brochureId, id)).limit(1);
    const slug = published || !moved ? b.slug : await uniqueSlug(slugBase({ kind: b.kind, category, clientName, period }));
    await database
      .update(brochures)
      // La fecha de corte sigue al mes mientras nadie la haya cambiado.
      .set({ clientName, category, period, slug, label, texts: carryOver(b.texts, b, { ...b, clientName, category, period }), stockCutoff: b.stockCutoff === b.period ? period : b.stockCutoff, updatedAt: new Date() })
      .where(eq(brochures.id, id));
    refresh();
    return { ok: true, message: published && moved ? "Datos guardados. El link sigue siendo el mismo." : "Datos guardados.", id };
  } catch (error) {
    console.error("[corregir datos]", error);
    return { ok: false, message: "No pudimos guardar los datos. Vuelve a intentarlo." };
  }
}

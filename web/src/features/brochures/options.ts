import "server-only";
import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import type { BrochureOption } from "./model";

const { brochures, brochureItems, brochureVersions } = schema;

export type BrochureFields = { kind: "mensual" | "demanda"; category: string; clientName: string | null; period: string | null };

const editedFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

/**
 * Las opciones de un mismo brochure: todos los del mismo tipo (o cliente) y mes, en el orden en que se crearon.
 * Se pueden armar varias y publicar la que más guste.
 */
export async function listOptions(f: BrochureFields): Promise<BrochureOption[]> {
  const database = db();
  const rows = await database
    .select()
    .from(brochures)
    .where(and(eq(brochures.kind, f.kind), f.period ? eq(brochures.period, f.period) : isNull(brochures.period), f.kind === "mensual" ? eq(brochures.category, f.category) : sql`lower(${brochures.clientName}) = lower(${f.clientName ?? ""})`))
    .orderBy(asc(brochures.createdAt));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [models, versions] = await Promise.all([
    database.select({ id: brochureItems.brochureId, n: count() }).from(brochureItems).where(inArray(brochureItems.brochureId, ids)).groupBy(brochureItems.brochureId),
    database.selectDistinct({ id: brochureVersions.brochureId }).from(brochureVersions).where(inArray(brochureVersions.brochureId, ids)),
  ]);
  const published = new Set(versions.map((v) => v.id));
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    state: r.retiredAt ? "retirado" : published.has(r.id) ? "publicado" : "borrador",
    models: models.find((m) => m.id === r.id)?.n ?? 0,
    edited: editedFormat.format(r.updatedAt),
  }));
}

const AUTO = /^Opción (\d+)$/;
/** Nombre puesto por la plataforma, no por la persona. */
export const isAutoLabel = (label: string | null) => label === null || AUTO.test(label);

/**
 * Nombre para una opción nueva: "Opción 3". Si las que ya estaban no tenían nombre, se les pone,
 * para que siempre se distingan. Sin otras opciones no hace falta nombre.
 */
export async function nextLabel(f: BrochureFields, exceptId?: string): Promise<string | null> {
  const others = (await listOptions(f)).filter((o) => o.id !== exceptId);
  if (others.length === 0) return null;
  const used = new Set(others.flatMap((o) => (o.label && AUTO.test(o.label) ? [Number(o.label.match(AUTO)![1])] : [])));
  for (const o of others.filter((x) => x.label === null)) {
    let n = 1;
    while (used.has(n)) n++;
    used.add(n);
    // No cambia updated_at: no es una edición del brochure.
    await db().update(brochures).set({ label: `Opción ${n}` }).where(eq(brochures.id, o.id));
  }
  return `Opción ${Math.max(1, ...used) + 1}`;
}

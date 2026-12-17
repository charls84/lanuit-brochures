import "server-only";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { connection } from "next/server";
import { getBrochure, getPublishedVersion, listVersions, type VersionSummary } from "@/features/brochure/data";
import { trackOf } from "@/features/brochure/music";
import type { BrochureData, BrochureSettings } from "@/features/brochure/types";
import { listFichas, type AssetView, type FichaView } from "@/features/fichas/data";
import { db, schema } from "@/lib/db/client";
import type { Framing } from "@/lib/db/schema";
import type { PageSlot } from "@/lib/images/sizes";
import type { BrochureMeta, BrochureOption, BuilderState } from "./model";
import { listOptions } from "./options";

const { brochures, brochureItems, assets, libraryPhotos } = schema;

/** Foto de la biblioteca tal como la usa el armado. */
export type LibraryChoice = AssetView & { title: string | null; /** Páginas para las que se clasificó. */ pages: PageSlot[] };

export type BrochureListItem = { meta: BrochureMeta; data: BrochureData; updatedAt: Date; publishedVersion: number | null };

/** Brochures del más reciente al más antiguo, con lo necesario para mostrar su portada. */
export async function listBrochuresAdmin(): Promise<BrochureListItem[]> {
  await connection();
  const rows = await db().select().from(brochures)
    // Los que van sin mes se ubican por el mes en que se crearon.
    .orderBy(desc(sql`coalesce(${brochures.period}, date_trunc('month', ${brochures.createdAt})::date)`), desc(brochures.createdAt));
  const items = await Promise.all(
    rows.map(async (r): Promise<BrochureListItem | null> => {
      const [data, versions] = await Promise.all([getBrochure(r.slug), listVersions(r.id)]);
      return data ? { meta: toMeta(r), data, updatedAt: r.updatedAt, publishedVersion: r.retiredAt ? null : (versions[0]?.version ?? null) } : null;
    }),
  );
  return items.filter((i): i is BrochureListItem => i !== null);
}

function toMeta(r: typeof brochures.$inferSelect): BrochureMeta {
  return { id: r.id, slug: r.slug, kind: r.kind, category: r.category, clientName: r.clientName, period: r.period, status: r.status, updatedAt: r.updatedAt.toISOString(), retired: r.retiredAt !== null, label: r.label };
}

export type BuilderData = {
  meta: BrochureMeta;
  initial: BuilderState;
  settings: BrochureSettings;
  fichas: FichaView[];
  /** Fotos subidas solo para este brochure antes de existir la biblioteca. */
  ownPhotos: AssetView[];
  /** Fotos de la biblioteca, de la más reciente a la más antigua. */
  library: LibraryChoice[];
  versions: VersionSummary[];
  /** Lo que ven los clientes hoy: la última versión publicada, tal como se congeló. */
  published: BrochureData | null;
  /** Todas las opciones de este mes, incluida esta. */
  options: BrochureOption[];
};

export async function getBuilderData(id: string): Promise<BuilderData | null> {
  await connection();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const database = db();
  const [row] = await database.select().from(brochures).where(eq(brochures.id, id)).limit(1);
  if (!row) return null;

  const [brochure, options, fichas, items, versions, libraryRows] = await Promise.all([
    getBrochure(row.slug),
    listOptions(row),
    listFichas(),
    database.select().from(brochureItems).where(eq(brochureItems.brochureId, id)).orderBy(asc(brochureItems.position)),
    listVersions(id),
    database.select({ title: libraryPhotos.title, pages: libraryPhotos.pages, asset: assets }).from(libraryPhotos).innerJoin(assets, eq(libraryPhotos.assetId, assets.id)).orderBy(desc(libraryPhotos.createdAt)),
  ]);
  const toView = (a: typeof assets.$inferSelect): AssetView => ({ id: a.id, url: a.url, printUrl: a.variants.print ?? a.url, screenUrl: a.variants.screen ?? a.url, width: a.width, height: a.height });
  const library: LibraryChoice[] = libraryRows.map((r) => ({ ...toView(r.asset), title: r.title, pages: r.pages }));
  const published = versions.length ? ((await getPublishedVersion(row.slug))?.data ?? null) : null;
  if (!brochure) return null;

  // Fotos de páginas que no son de una ficha ni de la biblioteca: fotos propias subidas antes de la biblioteca.
  const knownIds = new Set([...fichas.flatMap((f) => (f.photos.ambiente ? [f.photos.ambiente.id] : [])), ...library.map((p) => p.id)]);
  const slotIds = [row.coverAssetId, row.backAssetId, row.introAssetId, row.indexAssetId, row.quoteAssetId].filter((x): x is string => x !== null && !knownIds.has(x));
  const ownRows = slotIds.length ? await database.select().from(assets).where(inArray(assets.id, slotIds)) : [];
  const ownPhotos: AssetView[] = ownRows.map(toView);

  const slot = (assetId: string | null, framing: Framing | null) =>
    assetId ? { assetId, framing: framing ?? { x: 50, y: 50, zoom: 1 } } : null;

  return {
    meta: toMeta(row),
    settings: brochure.settings,
    fichas,
    ownPhotos,
    library,
    versions,
    published,
    options,
    initial: {
      items: items.map((i) => ({ fichaId: i.fichaId, featured: i.featured, comingSoon: i.comingSoon, layout: i.layout })),
      cover: slot(row.coverAssetId, row.coverFraming),
      back: slot(row.backAssetId, row.backFraming),
      intro: slot(row.introAssetId, row.introFraming),
      index: slot(row.indexAssetId, row.indexFraming),
      quote: slot(row.quoteAssetId, row.quoteFraming),
      texts: row.texts ?? {},
      stockCutoff: row.stockCutoff ?? "",
      template: row.template,
      accent: row.accent,
      titleFont: row.titleFont,
      textFont: row.textFont,
      showKicker: row.showKicker,
      showDesigner: row.showDesigner,
      music: trackOf(row.music),
      quoteEnabled: row.quoteEnabled,
      quoteText: row.quoteText ?? "",
      quoteAuthor: row.quoteAuthor ?? "",
    },
  };
}

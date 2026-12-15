import "server-only";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import { db, schema } from "@/lib/db/client";
import type { Framing } from "@/lib/db/schema";
import { SEED_SETTINGS } from "@/features/fichas/seed-data";
import type { BrochureData, BrochureSettings, PageImage, PhotoChoice } from "./types";

const { brochures, brochureItems, brochureVersions, fichas, brands, assets, settings } = schema;

const CENTER: Framing = { x: 50, y: 50, zoom: 1 };

/**
 * Lee un brochure completo por su dirección (slug): datos, modelos en orden, fotos y datos de La Nuit.
 * `cache` evita consultar dos veces en la misma solicitud (metadatos y página).
 */
export const getBrochure = cache(loadBrochure);

async function loadBrochure(slug: string): Promise<BrochureData | null> {
  await connection();
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const database = db();

  const [b] = await database.select().from(brochures).where(eq(brochures.slug, slug)).limit(1);
  if (!b) return null;

  const rows = await database
    .select({ item: brochureItems, ficha: fichas, brandName: brands.name, brandLogoId: brands.logoAssetId })
    .from(brochureItems)
    .innerJoin(fichas, eq(brochureItems.fichaId, fichas.id))
    .innerJoin(brands, eq(fichas.brandId, brands.id))
    .where(eq(brochureItems.brochureId, b.id))
    .orderBy(asc(brochureItems.position));

  const [settingsRow] = await database.select().from(settings).where(eq(settings.id, 1)).limit(1);

  const assetIds = [
    ...rows.flatMap((r) => [r.ficha.ambientAssetId, r.ficha.dimensionAssetId, r.ficha.productAssetId, r.brandLogoId]),
    b.coverAssetId,
    b.introAssetId,
    b.indexAssetId,
    b.backAssetId,
    settingsRow?.logoAssetId ?? null,
  ].filter((id): id is string => Boolean(id));

  const assetRows = assetIds.length ? await database.select().from(assets).where(inArray(assets.id, assetIds)) : [];
  const images = new Map<string, PageImage>(
    assetRows.map((a) => [a.id, { printUrl: a.variants.print ?? a.url, screenUrl: a.variants.screen ?? a.url, width: a.width, height: a.height }]),
  );
  const img = (id: string | null) => (id ? (images.get(id) ?? null) : null);
  const choice = (id: string | null, framing: Framing | null): PhotoChoice => {
    const image = img(id);
    return image ? { image, framing: framing ?? CENTER } : null;
  };

  // Un brochure publicado usa la copia de los datos con los que se publicó.
  const snapshot = b.settingsSnapshot as Partial<BrochureSettings> | null;
  const s = snapshot ?? settingsRow ?? null;
  const settingsView: BrochureSettings = {
    introTitle: s?.introTitle ?? SEED_SETTINGS.introTitle,
    introText: s?.introText ?? SEED_SETTINGS.introText,
    tagline: s?.tagline ?? SEED_SETTINGS.tagline,
    web: s?.web ?? SEED_SETTINGS.web,
    whatsapp: s?.whatsapp ?? SEED_SETTINGS.whatsapp,
    instagram: s?.instagram ?? SEED_SETTINGS.instagram,
    availabilityNote: s?.availabilityNote ?? SEED_SETTINGS.availabilityNote,
    logo: img(settingsRow?.logoAssetId ?? null),
  };

  return {
    id: b.id,
    slug: b.slug,
    kind: b.kind,
    category: b.category,
    clientName: b.clientName,
    period: b.period,
    stockCutoff: b.stockCutoff,
    template: b.template,
    accent: b.accent,
    titleFont: b.titleFont,
    textFont: b.textFont,
    showKicker: b.showKicker,
    showDesigner: b.showDesigner,
    quote: b.quoteEnabled && b.quoteText ? { text: b.quoteText, author: b.quoteAuthor } : null,
    settings: settingsView,
    cover: choice(b.coverAssetId, b.coverFraming),
    intro: choice(b.introAssetId, b.introFraming),
    index: choice(b.indexAssetId, b.indexFraming),
    back: choice(b.backAssetId, b.backFraming),
    models: rows.map(({ item, ficha, brandName, brandLogoId }) => ({
      fichaId: ficha.id,
      name: ficha.name,
      variant: ficha.variant,
      brand: brandName,
      brandLogo: img(brandLogoId),
      category: ficha.category,
      designer: ficha.designer,
      body: ficha.body,
      ambient: img(ficha.ambientAssetId),
      framing: ficha.ambientFraming,
      dimension: img(ficha.dimensionAssetId),
      product: img(ficha.productAssetId),
      featured: item.featured,
      comingSoon: item.comingSoon,
    })),
  };
}

export type PublishedVersion = {
  id: string;
  version: number;
  publishedAt: Date;
  data: BrochureData;
  pdfUrl: string | null;
  previewUrl: string | null;
};

/**
 * Última versión publicada de un brochure (lo que ve el cliente), o una versión puntual por su id.
 * Un brochure retirado no tiene versión para el cliente.
 */
export async function getPublishedVersion(slug: string, versionId?: string): Promise<PublishedVersion | null> {
  await connection();
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  if (versionId && !/^[0-9a-f-]{36}$/i.test(versionId)) return null;
  const database = db();
  const [row] = await database
    .select({ v: brochureVersions })
    .from(brochureVersions)
    .innerJoin(brochures, eq(brochureVersions.brochureId, brochures.id))
    .where(versionId ? and(eq(brochures.slug, slug), eq(brochureVersions.id, versionId)) : and(eq(brochures.slug, slug), isNull(brochures.retiredAt)))
    .orderBy(desc(brochureVersions.version))
    .limit(1);
  if (!row) return null;
  const ids = [row.v.pdfAssetId, row.v.previewAssetId].filter((x): x is string => x !== null);
  const files = ids.length ? await database.select({ id: assets.id, url: assets.url }).from(assets).where(inArray(assets.id, ids)) : [];
  const url = (id: string | null) => files.find((f) => f.id === id)?.url ?? null;
  return { id: row.v.id, version: row.v.version, publishedAt: row.v.publishedAt, data: row.v.snapshot as BrochureData, pdfUrl: url(row.v.pdfAssetId), previewUrl: url(row.v.previewAssetId) };
}

export const getPublished = cache((slug: string) => getPublishedVersion(slug));

/** Dirección pública de la imagen de vista previa (portada) de la versión publicada. */
export async function getPreviewUrl(slug: string): Promise<string | null> {
  return (await getPublished(slug))?.previewUrl ?? null;
}

export type VersionSummary = { id: string; version: number; publishedAt: Date; pdfUrl: string | null };

/** Historial de versiones publicadas, de la más reciente a la más antigua. */
export async function listVersions(brochureId: string): Promise<VersionSummary[]> {
  await connection();
  const rows = await db()
    .select({ id: brochureVersions.id, version: brochureVersions.version, publishedAt: brochureVersions.publishedAt, pdfUrl: assets.url })
    .from(brochureVersions)
    .leftJoin(assets, eq(brochureVersions.pdfAssetId, assets.id))
    .where(eq(brochureVersions.brochureId, brochureId))
    .orderBy(desc(brochureVersions.version));
  return rows;
}

/** Datos fijos de La Nuit vigentes (para vistas previas fuera de un brochure). */
export async function getLaNuitSettings(): Promise<BrochureSettings> {
  await connection();
  const database = db();
  const [row] = await database.select().from(settings).where(eq(settings.id, 1)).limit(1);
  const [logo] = row?.logoAssetId ? await database.select().from(assets).where(eq(assets.id, row.logoAssetId)).limit(1) : [];
  return {
    introTitle: row?.introTitle ?? SEED_SETTINGS.introTitle,
    introText: row?.introText ?? SEED_SETTINGS.introText,
    tagline: row?.tagline ?? SEED_SETTINGS.tagline,
    web: row?.web ?? SEED_SETTINGS.web,
    whatsapp: row?.whatsapp ?? SEED_SETTINGS.whatsapp,
    instagram: row?.instagram ?? SEED_SETTINGS.instagram,
    availabilityNote: row?.availabilityNote ?? SEED_SETTINGS.availabilityNote,
    logo: logo ? { printUrl: logo.variants.screen ?? logo.url, screenUrl: logo.variants.screen ?? logo.url, width: logo.width, height: logo.height } : null,
  };
}

import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import { db, schema } from "@/lib/db/client";
import type { Framing } from "@/lib/db/schema";
import { SEED_SETTINGS } from "@/features/fichas/seed-data";
import type { BrochureData, BrochureSettings, PageImage, PhotoChoice } from "./types";

const { brochures, brochureItems, fichas, brands, assets, settings } = schema;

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

/** Dirección pública de la imagen de vista previa (portada), si ya se generó con el PDF. */
export async function getPreviewUrl(slug: string): Promise<string | null> {
  await connection();
  const [row] = await db()
    .select({ url: assets.url })
    .from(brochures)
    .innerJoin(assets, eq(brochures.previewAssetId, assets.id))
    .where(eq(brochures.slug, slug))
    .limit(1);
  return row?.url ?? null;
}

export async function listBrochures(): Promise<{ slug: string; category: string; period: string; items: number }[]> {
  await connection();
  const rows = await db().select().from(brochures).orderBy(asc(brochures.createdAt));
  const counts = await db().select({ id: brochureItems.brochureId }).from(brochureItems);
  return rows.map((r) => ({ slug: r.slug, category: r.category, period: r.period, items: counts.filter((c) => c.id === r.id).length }));
}

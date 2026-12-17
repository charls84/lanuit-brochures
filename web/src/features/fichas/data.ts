import "server-only";
import { asc, count, eq, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db/client";
import type { Framing } from "@/lib/db/schema";
import { normalizeText } from "@/lib/db/validation";
import { PHOTO_FORMATS, type PhotoFormat, type PhotoKind } from "@/lib/images/sizes";

export type AssetView = {
  id: string;
  url: string;
  /** Versión para el PDF (o el original si no existe). */
  printUrl: string;
  screenUrl: string;
  width: number | null;
  height: number | null;
};

export type FichaView = {
  id: string;
  name: string;
  variant: string | null;
  brandId: string;
  brand: string;
  brandLogo: AssetView | null;
  designer: string | null;
  category: (typeof schema.fichas.$inferSelect)["category"];
  body: string;
  framing: Framing;
  /** Foto y encuadre propios de cada formato (null = usa la principal). */
  formats: Record<PhotoFormat, { photo: AssetView | null; framing: Framing | null }>;
  inventoryCodes: string[];
  photos: Record<PhotoKind, AssetView | null>;
};

export type BrandView = { id: string; name: string; logo: AssetView | null; fichas: number };

const { fichas, fichaPhotos, brands, assets } = schema;

async function loadAssets(ids: (string | null)[]): Promise<Map<string, AssetView>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return new Map();
  const rows = await db().select().from(assets).where(inArray(assets.id, wanted));
  return new Map(
    rows.map((a) => [
      a.id,
      { id: a.id, url: a.url, printUrl: a.variants.print ?? a.url, screenUrl: a.variants.screen ?? a.url, width: a.width, height: a.height },
    ]),
  );
}

type Row = { ficha: typeof fichas.$inferSelect; brand: string; brandLogoId: string | null };

async function toViews(rows: Row[]): Promise<FichaView[]> {
  const ids = rows.map((r) => r.ficha.id);
  const extra = ids.length ? await db().select().from(fichaPhotos).where(inArray(fichaPhotos.fichaId, ids)) : [];
  const map = await loadAssets([...rows.flatMap((r) => [r.ficha.ambientAssetId, r.ficha.dimensionAssetId, r.ficha.productAssetId, r.brandLogoId]), ...extra.map((p) => p.assetId)]);
  const get = (id: string | null) => (id ? (map.get(id) ?? null) : null);
  return rows.map(({ ficha, brand, brandLogoId }) => ({
    id: ficha.id,
    name: ficha.name,
    variant: ficha.variant,
    brandId: ficha.brandId,
    brand,
    brandLogo: get(brandLogoId),
    designer: ficha.designer,
    category: ficha.category,
    body: ficha.body,
    framing: ficha.ambientFraming,
    formats: Object.fromEntries(
      PHOTO_FORMATS.map((format) => {
        const own = extra.find((p) => p.fichaId === ficha.id && p.format === format);
        return [format, { photo: get(own?.assetId ?? null), framing: own?.framing ?? null }];
      }),
    ) as FichaView["formats"],
    inventoryCodes: ficha.inventoryCodes,
    photos: { ambiente: get(ficha.ambientAssetId), dibujo: get(ficha.dimensionAssetId), producto: get(ficha.productAssetId) },
  }));
}

function selectFichas() {
  return db()
    .select({ ficha: fichas, brand: brands.name, brandLogoId: brands.logoAssetId })
    .from(fichas)
    .innerJoin(brands, eq(fichas.brandId, brands.id));
}

export async function listFichas(): Promise<FichaView[]> {
  await connection();
  return toViews(await selectFichas().orderBy(asc(fichas.name)));
}

export async function getFicha(id: string): Promise<FichaView | null> {
  await connection();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [view] = await toViews(await selectFichas().where(eq(fichas.id, id)).limit(1));
  return view ?? null;
}

/** Textos de las demás fichas, para avisar si se repite uno. */
export async function listFichaTexts(): Promise<{ id: string; name: string; body: string }[]> {
  await connection();
  return db().select({ id: fichas.id, name: fichas.name, body: fichas.body }).from(fichas);
}

/** Para cada ficha, la primera otra ficha con el mismo texto (si hay). */
export function findTwins(list: { id: string; name: string; body: string }[]): Map<string, string> {
  const byText = new Map<string, { id: string; name: string }[]>();
  for (const f of list) {
    const key = normalizeText(f.body);
    if (!key) continue;
    byText.set(key, [...(byText.get(key) ?? []), f]);
  }
  const twins = new Map<string, string>();
  for (const group of byText.values()) {
    if (group.length < 2) continue;
    for (const f of group) twins.set(f.id, group.find((o) => o.id !== f.id)!.name);
  }
  return twins;
}

export async function listBrands(): Promise<BrandView[]> {
  await connection();
  const rows = await db()
    .select({ id: brands.id, name: brands.name, logoAssetId: brands.logoAssetId, fichas: count(fichas.id) })
    .from(brands)
    .leftJoin(fichas, eq(fichas.brandId, brands.id))
    .groupBy(brands.id)
    .orderBy(asc(brands.name));
  const map = await loadAssets(rows.map((r) => r.logoAssetId));
  return rows.map((r) => ({ id: r.id, name: r.name, logo: r.logoAssetId ? (map.get(r.logoAssetId) ?? null) : null, fichas: r.fichas }));
}

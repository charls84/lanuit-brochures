import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db/client";
import type { PhotoKind } from "@/lib/images/sizes";

export type AssetView = {
  id: string;
  url: string;
  screenUrl: string;
  width: number | null;
  height: number | null;
};

export type FichaView = {
  id: string;
  name: string;
  brand: string;
  designer: string | null;
  body: string;
  zoom: number;
  photos: Record<PhotoKind, AssetView | null>;
};

const { fichas, brands, assets } = schema;

async function loadAssets(ids: (string | null)[]): Promise<Map<string, AssetView>> {
  const wanted = ids.filter((id): id is string => Boolean(id));
  if (wanted.length === 0) return new Map();
  const rows = await db().select().from(assets).where(inArray(assets.id, wanted));
  return new Map(
    rows.map((a) => [a.id, { id: a.id, url: a.url, screenUrl: a.variants.screen ?? a.url, width: a.width, height: a.height }]),
  );
}

async function toViews(rows: { ficha: typeof fichas.$inferSelect; brand: string }[]): Promise<FichaView[]> {
  const map = await loadAssets(rows.flatMap((r) => [r.ficha.ambientAssetId, r.ficha.dimensionAssetId, r.ficha.productAssetId]));
  const get = (id: string | null) => (id ? (map.get(id) ?? null) : null);
  return rows.map(({ ficha, brand }) => ({
    id: ficha.id,
    name: ficha.name,
    brand,
    designer: ficha.designer,
    body: ficha.body,
    zoom: ficha.ambientFraming.zoom,
    photos: { ambiente: get(ficha.ambientAssetId), dibujo: get(ficha.dimensionAssetId), producto: get(ficha.productAssetId) },
  }));
}

export async function listFichas(): Promise<FichaView[]> {
  await connection();
  const rows = await db()
    .select({ ficha: fichas, brand: brands.name })
    .from(fichas)
    .innerJoin(brands, eq(fichas.brandId, brands.id))
    .orderBy(asc(fichas.createdAt), asc(fichas.name));
  return toViews(rows);
}

export async function getFicha(id: string): Promise<FichaView | null> {
  await connection();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await db()
    .select({ ficha: fichas, brand: brands.name })
    .from(fichas)
    .innerJoin(brands, eq(fichas.brandId, brands.id))
    .where(eq(fichas.id, id))
    .limit(1);
  const [view] = await toViews(rows);
  return view ?? null;
}

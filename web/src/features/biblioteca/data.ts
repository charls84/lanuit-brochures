import "server-only";
import { desc, eq, or } from "drizzle-orm";
import { connection } from "next/server";
import { coverLine, periodLabel } from "@/features/brochure/pages";
import { db, schema } from "@/lib/db/client";
import type { PageSlot } from "@/lib/images/sizes";

const { libraryPhotos, assets, brochures } = schema;

export type LibraryPhoto = {
  id: string;
  assetId: string;
  title: string | null;
  url: string;
  printUrl: string;
  screenUrl: string;
  width: number | null;
  height: number | null;
  createdAt: Date;
  /** Páginas para las que se clasificó. */
  pages: PageSlot[];
  /** Brochures que la usan hoy en alguna de sus páginas. */
  usedIn: { id: string; title: string }[];
};

/** Todas las fotos de la biblioteca, de la más reciente a la más antigua, con dónde se usan. */
export async function listLibraryPhotos(): Promise<LibraryPhoto[]> {
  await connection();
  const database = db();
  const [rows, used] = await Promise.all([
    database.select({ photo: libraryPhotos, asset: assets }).from(libraryPhotos).innerJoin(assets, eq(libraryPhotos.assetId, assets.id)).orderBy(desc(libraryPhotos.createdAt)),
    database
      .select({ id: brochures.id, kind: brochures.kind, category: brochures.category, clientName: brochures.clientName, period: brochures.period, cover: brochures.coverAssetId, back: brochures.backAssetId, intro: brochures.introAssetId, index: brochures.indexAssetId, quote: brochures.quoteAssetId })
      .from(brochures)
      .innerJoin(libraryPhotos, or(eq(brochures.coverAssetId, libraryPhotos.assetId), eq(brochures.backAssetId, libraryPhotos.assetId), eq(brochures.introAssetId, libraryPhotos.assetId), eq(brochures.indexAssetId, libraryPhotos.assetId), eq(brochures.quoteAssetId, libraryPhotos.assetId))),
  ]);
  return rows.map(({ photo, asset }) => {
    const usedIn = used
      .filter((b) => [b.cover, b.back, b.intro, b.index, b.quote].includes(asset.id))
      .map((b) => ({ id: b.id, title: `${coverLine(b)} · ${periodLabel(b.period)}` }))
      .filter((b, i, all) => all.findIndex((x) => x.id === b.id) === i);
    return {
      id: photo.id,
      assetId: asset.id,
      title: photo.title,
      url: asset.url,
      printUrl: asset.variants.print ?? asset.url,
      screenUrl: asset.variants.screen ?? asset.url,
      width: asset.width,
      height: asset.height,
      createdAt: photo.createdAt,
      pages: photo.pages,
      usedIn,
    };
  });
}

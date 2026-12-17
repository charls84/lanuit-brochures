import { missingForBrochure } from "@/lib/db/validation";
import { formatFor, orientation, pickPhoto } from "@/features/brochure/photos";
import type { FichaView } from "./data";

/** La ficha con la forma que usan las páginas, para elegir sus fotos. */
export const photosOf = (f: FichaView) => ({ ambient: f.photos.ambiente, framing: f.framing, formats: Object.fromEntries(Object.entries(f.formats).map(([k, v]) => [k, { image: v.photo, framing: v.framing }])) });

/** Lo que le falta a una ficha y si su foto se ve borrosa en su página de Galería. */
export function fichaStatus(f: FichaView): { missing: string[]; smallPhoto: boolean } {
  const missing = missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null });
  const photos = photosOf(f);
  const smallPhoto = pickPhoto(photos, formatFor("galeria", orientation(photos)))?.quality === "borrosa";
  return { missing, smallPhoto };
}

/** Nombre con su variante: "Coco Doble". */
export function fullName(f: Pick<FichaView, "name" | "variant">): string {
  return f.variant ? `${f.name} ${f.variant}` : f.name;
}

import { missingForBrochure } from "@/lib/db/validation";
import { isLargeEnough, minimumFor } from "@/lib/images/sizes";
import type { FichaView } from "./data";

/** Lo que le falta a una ficha y si su foto de ambiente es pequeña para la plantilla Galería. */
export function fichaStatus(f: FichaView): { missing: string[]; smallPhoto: boolean } {
  const missing = missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null });
  const a = f.photos.ambiente;
  const size = a?.width && a.height ? { width: a.width, height: a.height } : null;
  const smallPhoto = size ? !isLargeEnough(size, minimumFor("ambiente", size), f.framing.zoom) : false;
  return { missing, smallPhoto };
}

/** Nombre con su variante: "Coco Doble". */
export function fullName(f: Pick<FichaView, "name" | "variant">): string {
  return f.variant ? `${f.name} ${f.variant}` : f.name;
}

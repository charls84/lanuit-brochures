import { CENTER, FORMATS, PHOTO_FORMATS, orientationOf, qualityOf, sizeOf, visibleShare, type PhotoFormat, type Quality } from "@/lib/images/sizes";
import type { Framing } from "@/lib/db/schema";
import type { BrochureModel, PageImage } from "./types";

type Orientation = "vertical" | "horizontal";

/** La foto que sale en un recuadro, y de dónde salió. */
export type PhotoPick = {
  image: PageImage;
  framing: Framing;
  format: PhotoFormat;
  /** De qué foto de la ficha viene: la de ese formato, la principal u otra que se adapta mejor. */
  from: PhotoFormat | "principal";
  /** La ficha tiene una foto hecha para este formato. */
  own: boolean;
  /** Parte de la foto que se alcanza a ver (0 a 1). */
  share: number;
  quality: Quality;
};

/** Forma de la página del modelo: la que se eligió en el brochure o, si no, la de la foto principal. */
export function orientation(model: Pick<BrochureModel, "ambient" | "layout">): Orientation {
  if (model.layout) return model.layout;
  const size = sizeOf(model.ambient);
  return size ? orientationOf(size) : "vertical";
}

/** El formato de foto que pide la página de un modelo. Revista usa una vertical más alta; la horizontal sirve en todas. */
export function formatFor(template: string, shape: Orientation): PhotoFormat {
  if (shape === "horizontal") return "horizontal";
  return template === "revista" ? "alta" : "vertical";
}

/**
 * Elige la foto para un formato: la propia si la hay; si no, la de la ficha que mejor se adapta (la que más se ve y
 * menos se agranda). La principal tiene preferencia: solo se cambia por otra si gana con claridad.
 */
export function pickPhoto(model: Pick<BrochureModel, "ambient" | "framing" | "framingRevista" | "formats">, format: PhotoFormat): PhotoPick | null {
  const box = FORMATS[format].min;
  const entry = model.formats?.[format];
  const measure = (image: PageImage, framing: Framing) => {
    const size = sizeOf(image);
    return size ? { share: visibleShare(size, box, framing.zoom), quality: qualityOf(size, box, framing.zoom) } : { share: 1, quality: "nitida" as Quality };
  };
  if (entry?.image) {
    const framing = entry.framing ?? CENTER;
    return { image: entry.image, framing, format, from: format, own: true, ...measure(entry.image, framing) };
  }

  const score = (image: PageImage) => {
    const size = sizeOf(image);
    if (!size) return 0;
    const enlarge = Math.max(box.width / size.width, box.height / size.height);
    return visibleShare(size, box) * Math.min(1, 1 / enlarge);
  };
  let best: { image: PageImage; from: PhotoFormat | "principal" } | null = model.ambient ? { image: model.ambient, from: "principal" } : null;
  let bestScore = best ? score(best.image) * 1.15 : 0;
  for (const other of PHOTO_FORMATS) {
    const image = model.formats?.[other]?.image;
    if (image && score(image) > bestScore) {
      best = { image, from: other };
      bestScore = score(image);
    }
  }
  if (!best) return null;
  const inherited = best.from === "principal" ? ((format === "alta" ? model.framingRevista : null) ?? model.framing) : (model.formats?.[best.from]?.framing ?? CENTER);
  const framing = entry?.framing ?? inherited;
  return { image: best.image, framing, format, from: best.from, own: false, ...measure(best.image, framing) };
}

/** La foto de la página de un modelo en una plantilla. */
export function modelPhoto(model: BrochureModel, template: string): PhotoPick | null {
  return pickPhoto(model, formatFor(template, orientation(model)));
}

/** La foto queda mal resuelta: sale borrosa o se corta más de la mitad. Conviene subir la de ese formato. */
export const needsPhoto = (pick: PhotoPick | null) => pick !== null && !pick.own && (pick.quality === "borrosa" || pick.share < 0.5);

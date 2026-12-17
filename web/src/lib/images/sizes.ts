/**
 * Medidas mínimas de las fotos. Salen del tamaño real de cada recuadro en una página A4
 * (210 × 297 mm) a 150 puntos por pulgada, igual que en el prototipo (plan §8c).
 * La proporción de cada medida es la de su recuadro: con ella se calcula cuánto se recorta una foto.
 */
export type PhotoKind = "ambiente" | "dibujo" | "producto";
export type Size = { width: number; height: number };
/** Imágenes que procesa la aplicación: las tres de la ficha y el logo de una marca. */
export type ImageKind = PhotoKind | "logo" | "portada";

export const PHOTO_KINDS: PhotoKind[] = ["ambiente", "dibujo", "producto"];

export const PHOTO_LABELS: Record<PhotoKind, string> = {
  ambiente: "Foto de ambiente",
  dibujo: "Dibujo de dimensiones",
  producto: "Foto de producto sin fondo",
};

export const PHOTO_REQUIRED: Record<PhotoKind, boolean> = { ambiente: true, dibujo: false, producto: false };

/** Mínimos por recuadro. `ambiente…` vale para Galería, Nocturna y Color, que usan el mismo. */
export const MIN_SIZE = {
  ambienteVertical: { width: 446, height: 735 },
  /** Plantilla Revista: la foto va hasta el borde, así que necesita más píxeles. */
  revistaVertical: { width: 596, height: 1755 },
  revistaHorizontal: { width: 1240, height: 744 },
  /** Modelo destacado, foto a página completa. */
  paginaCompleta: { width: 1250, height: 1760 },
  dibujo: { width: 500, height: 300 },
  producto: { width: 400, height: 400 },
  /** Logo de marca: se imprime pequeño, pero conviene que sea nítido. */
  logo: { width: 400, height: 120 },
  /** Fotos propias del brochure. Portada y contraportada: página completa. */
  portada: { width: 1250, height: 1760 },
  /** La portada de Revista usa la foto en el 63 % de arriba; la de Color, en el 54 % de abajo. */
  portadaRevista: { width: 1240, height: 1100 },
  portadaColor: { width: 1240, height: 950 },
  introduccion: { width: 446, height: 735 },
  indice: { width: 446, height: 735 },
} satisfies Record<string, Size>;

/**
 * Formatos de la foto de ambiente de una ficha. Con una sola foto (la principal) alcanza; las demás son opcionales y
 * evitan que una plantilla corte la lámpara o la agrande de más. `min` es el recuadro a 150 ppp; `ideal`, lo que conviene pedir.
 */
export const PHOTO_FORMATS = ["vertical", "alta", "horizontal", "completa"] as const;
export type PhotoFormat = (typeof PHOTO_FORMATS)[number];
export const FORMATS: Record<PhotoFormat, { name: string; use: string; lamp: string; min: Size; ideal: Size }> = {
  vertical: { name: "Vertical", use: "Galería, Nocturna y Color", lamp: "Lámpara centrada, con aire a los lados.", min: MIN_SIZE.ambienteVertical, ideal: { width: 1000, height: 1650 } },
  alta: { name: "Vertical alta", use: "Revista", lamp: "Encuadre alto y angosto: la lámpara al centro.", min: MIN_SIZE.revistaVertical, ideal: { width: 700, height: 2060 } },
  horizontal: { name: "Horizontal", use: "Todas las plantillas", lamp: "Lámpara centrada, con aire arriba y abajo.", min: MIN_SIZE.revistaHorizontal, ideal: { width: 1600, height: 960 } },
  completa: { name: "Página completa", use: "Modelo destacado", lamp: "Deja libre la parte de abajo: ahí va el nombre.", min: MIN_SIZE.paginaCompleta, ideal: { width: 1500, height: 2120 } },
};
export const CENTER = { x: 50, y: 50, zoom: 1 };

/** Las medidas de una imagen, si se conocen. */
export function sizeOf(image: { width: number | null; height: number | null } | null | undefined): Size | null {
  return image?.width && image.height ? { width: image.width, height: image.height } : null;
}

export function orientationOf(size: Size): "vertical" | "horizontal" {
  return size.width > size.height ? "horizontal" : "vertical";
}

/** Mínimo del dibujo y de la foto de producto. */
export function minimumFor(kind: "dibujo" | "producto"): Size {
  return kind === "dibujo" ? MIN_SIZE.dibujo : MIN_SIZE.producto;
}

/** Cómo se verá impresa. Nítida: 150 ppp o más. Aceptable: hasta 110 ppp, casi no se nota. Borrosa: menos. */
export type Quality = "nitida" | "aceptable" | "borrosa";
export const QUALITY_LABELS: Record<Quality, string> = { nitida: "Nítida", aceptable: "Aceptable", borrosa: "Borrosa" };

/**
 * Calidad de una foto en un recuadro. La foto se recorta para llenarlo (como object-fit: cover), así que cuenta
 * el lado más ajustado.
 */
export function qualityOf(size: Size, box: Size, zoom = 1): Quality {
  const scale = Math.max(box.width / size.width, box.height / size.height) * zoom;
  return scale <= 1.02 ? "nitida" : scale <= 1.36 ? "aceptable" : "borrosa";
}

/** Alcanza para no verse borrosa. */
export function isLargeEnough(size: Size, box: Size, zoom = 1): boolean {
  return qualityOf(size, box, zoom) !== "borrosa";
}

/** Qué parte de la foto se alcanza a ver en un recuadro que se llena recortando (de 0 a 1). */
export function visibleShare(size: Size, box: Size, zoom = 1): number {
  const photo = size.width / size.height;
  const frame = box.width / box.height;
  return Math.min(photo / frame, frame / photo) / zoom ** 2;
}

/** Páginas del brochure que llevan una foto elegida. */
export type PageSlot = "cover" | "back" | "intro" | "index" | "quote";

/** Medida mínima de la foto de una página según la plantilla (a 150 ppp, plan §8c). */
export function slotMinimum(slot: PageSlot, template: string): Size {
  if (slot === "cover") return template === "revista" ? MIN_SIZE.portadaRevista : template === "color" ? MIN_SIZE.portadaColor : MIN_SIZE.portada;
  // La contraportada y la cita llevan la foto a página completa en todas las plantillas.
  if (slot === "back" || slot === "quote") return MIN_SIZE.portada;
  return slot === "intro" ? MIN_SIZE.introduccion : MIN_SIZE.indice;
}

/** Para qué páginas alcanza una foto (sin acercar). */
export function photoFits(size: Size): { pagina: boolean; portadaParcial: boolean; interior: boolean } {
  return {
    pagina: isLargeEnough(size, MIN_SIZE.portada),
    portadaParcial: isLargeEnough(size, MIN_SIZE.portadaColor),
    interior: isLargeEnough(size, MIN_SIZE.introduccion) && isLargeEnough(size, MIN_SIZE.indice),
  };
}

/** La forma de una medida, en palabras. */
export function shapeOf(size: Size): string {
  const ratio = size.width / size.height;
  return ratio < 0.9 ? "Vertical" : ratio <= 1.15 ? "Casi cuadrada" : "Horizontal";
}

export function formatSize(size: Size): string {
  return `${size.width} × ${size.height} px`;
}

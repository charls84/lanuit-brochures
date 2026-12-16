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
  ambienteVertical: { width: 430, height: 708 },
  ambienteHorizontal: { width: 1000, height: 500 },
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
  introduccion: { width: 410, height: 650 },
  indice: { width: 425, height: 800 },
} satisfies Record<string, Size>;

/** Lo que conviene pedir para una ficha: alcanza para todas las plantillas (la vertical, también a página completa). */
export const RECOMMENDED = { vertical: { width: 1250, height: 1875 }, horizontal: { width: 1600, height: 1000 } } satisfies Record<string, Size>;

export function orientationOf(size: Size): "vertical" | "horizontal" {
  return size.width > size.height ? "horizontal" : "vertical";
}

export function minimumFor(kind: PhotoKind, size?: Size): Size {
  if (kind === "dibujo") return MIN_SIZE.dibujo;
  if (kind === "producto") return MIN_SIZE.producto;
  if (size && orientationOf(size) === "horizontal") return MIN_SIZE.ambienteHorizontal;
  return MIN_SIZE.ambienteVertical;
}

/**
 * ¿La foto alcanza para llenar el recuadro sin verse borrosa? La foto se recorta para llenar el
 * recuadro (como object-fit: cover), así que basta con que el lado más ajustado alcance.
 */
export function isLargeEnough(size: Size, box: Size, zoom = 1): boolean {
  const scale = Math.max(box.width / size.width, box.height / size.height) * zoom;
  return scale <= 1.02;
}

/** Recuadros donde puede ir la foto de ambiente. "galeria" es también el de Nocturna y Color. */
export type AmbientPlace = "galeria" | "revista" | "destacado";

/** El recuadro de la foto de ambiente, según el lugar y la forma de la foto. */
export function ambientBox(place: AmbientPlace, size: Size): Size {
  if (place === "destacado") return MIN_SIZE.paginaCompleta;
  if (place === "revista") return orientationOf(size) === "horizontal" ? MIN_SIZE.revistaHorizontal : MIN_SIZE.revistaVertical;
  return minimumFor("ambiente", size);
}

/** Mínimo de la foto de ambiente según la plantilla del brochure. */
export function ambientMinimum(template: string, size: Size): Size {
  return ambientBox(template === "revista" ? "revista" : "galeria", size);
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

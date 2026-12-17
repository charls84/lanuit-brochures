import type { Framing } from "@/lib/db/schema";
import type { PhotoFormat } from "@/lib/images/sizes";

/** Imagen lista para una página: dirección para el PDF, dirección para el link y medidas. */
export type PageImage = {
  printUrl: string;
  screenUrl: string;
  width: number | null;
  height: number | null;
};

export type BrochureModel = {
  fichaId: string;
  name: string;
  variant: string | null;
  brand: string;
  brandLogo: PageImage | null;
  /** Tipo de luminaria de la ficha (apliques, piso, mesa, descolgadas): va en el antetítulo. */
  category: string;
  designer: string | null;
  body: string;
  ambient: PageImage | null;
  framing: Framing;
  /** Solo en versiones publicadas antes de los formatos: encuadre propio en Revista. */
  framingRevista?: Framing | null;
  /** Fotos y encuadres propios por formato. Opcional porque las versiones publicadas antes no los tienen. */
  formats?: Partial<Record<PhotoFormat, { image: PageImage | null; framing: Framing | null }>>;
  /** Forma de la página, si se eligió en el brochure. Sin elegir, la de la foto principal. */
  layout?: "vertical" | "horizontal" | null;
  dimension: PageImage | null;
  product: PageImage | null;
  featured: boolean;
  comingSoon: boolean;
};

/** Títulos predeterminados por tipo de luminaria, y "seleccion" para los brochures de cliente. */
export type BrochureTitles = { cover: Record<string, string>; index: Record<string, string> };

/** Los textos de portada, introducción, índice y contraportada, ya resueltos para un brochure. */
export type PageTexts = {
  coverTitle: string;
  coverMonth: string;
  tagline: string;
  introTitle: string;
  introText: string;
  availabilityNote: string;
  indexTitle: string;
  closing: string;
  web: string;
  whatsapp: string;
  instagram: string;
};

export type BrochureSettings = {
  introTitle: string;
  introText: string;
  tagline: string;
  web: string;
  whatsapp: string;
  instagram: string;
  availabilityNote: string;
  /** Opcionales porque las versiones publicadas antes no los tienen. */
  titles?: BrochureTitles;
  closing?: string;
  logo: PageImage | null;
};

export type PhotoChoice = { image: PageImage; framing: Framing } | null;

export type BrochureData = {
  id: string;
  slug: string;
  kind: "mensual" | "demanda";
  category: string;
  clientName: string | null;
  /** Primer día del mes, AAAA-MM-DD. null: va sin fecha. */
  period: string | null;
  stockCutoff: string | null;
  /** Plantilla (galeria, revista, nocturna, color), color del mes y tipografías. */
  template: string;
  accent: string;
  titleFont: string;
  textFont: string;
  showKicker: boolean;
  showDesigner: boolean;
  /** Pista que suena al hojear; null = sin música. Opcional porque las versiones publicadas antes no la tienen. */
  music?: string | null;
  quote: { text: string; author: string | null } | null;
  /** Foto de fondo de la cita. Opcional porque las versiones publicadas antes no la tienen. */
  quotePhoto?: PhotoChoice;
  settings: BrochureSettings;
  /** Textos de las páginas, con lo que el brochure haya cambiado. Opcional porque las versiones publicadas antes no los tienen. */
  texts?: PageTexts;
  models: BrochureModel[];
  /** Fotos elegidas para portada, introducción e índice (null = la del modelo por defecto). */
  cover: PhotoChoice;
  /** Contraportada: si no se elige, repite la portada. Opcional porque las versiones publicadas antes no la tienen. */
  back?: PhotoChoice;
  intro: PhotoChoice;
  index: PhotoChoice;
};

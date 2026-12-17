import { z } from "zod";
import type { BrochureData, BrochureModel, BrochureSettings, PageImage, PhotoChoice } from "@/features/brochure/types";
import type { AssetView, FichaView } from "@/features/fichas/data";
import { framingSchema, missingForBrochure } from "@/lib/db/validation";
import type { Framing } from "@/lib/db/schema";
import { PHOTO_FORMATS } from "@/lib/images/sizes";
import { TEXT_FONTS, TITLE_FONTS, type TextFont, type TitleFont } from "@/features/brochure/fonts";
import { ACCENTS, TEMPLATES, type AccentKey, type TemplateKey } from "@/features/brochure/look";
import { TRACK_KEYS, type TrackKey } from "@/features/brochure/music";
import { TEXT_KEYS, resolveTexts, type TextOverrides } from "@/features/brochure/texts";

/** Páginas a las que se les elige foto. Sin elegir, la contraportada repite la de la portada. */
export const SLOTS = ["cover", "intro", "index", "quote", "back"] as const;
export type Slot = (typeof SLOTS)[number];
/** Pestañas del paso Fotos y textos. */
export type PageTab = Slot;
export const SLOT_LABELS: Record<Slot, string> = { cover: "Portada", back: "Contraportada", intro: "Introducción", index: "Índice", quote: "Cita" };
/** El nombre de la página dentro de una frase: "Foto de la cita". */
export const SLOT_IN_TEXT: Record<Slot, string> = { cover: "portada", back: "contraportada", intro: "introducción", index: "índice", quote: "la cita" };

/** Foto elegida para una página: null = la automática (la del 1.º, 2.º o 3.º modelo). */
export type SlotChoice = { assetId: string; framing: Framing } | null;

/** Lo que Sofía cambia en el armado. Se guarda solo, todo junto. */
export type BuilderState = {
  /** `layout`: forma de la página; null = la de la foto principal. */
  items: { fichaId: string; featured: boolean; comingSoon: boolean; layout: "vertical" | "horizontal" | null }[];
  cover: SlotChoice;
  back: SlotChoice;
  intro: SlotChoice;
  index: SlotChoice;
  /** Foto de fondo de la cita (null = sin foto). */
  quote: SlotChoice;
  /** Textos de las páginas que este brochure cambió. */
  texts: TextOverrides;
  stockCutoff: string;
  template: string;
  accent: string;
  titleFont: string;
  textFont: string;
  showKicker: boolean;
  showDesigner: boolean;
  /** Música al hojear (null = sin música). */
  music: TrackKey | null;
  quoteEnabled: boolean;
  quoteText: string;
  quoteAuthor: string;
};

export type BrochureMeta = {
  id: string;
  slug: string;
  kind: "mensual" | "demanda";
  category: string;
  clientName: string | null;
  period: string | null;
  status: string;
  /** Momento del último guardado (ISO): evita que dos pestañas se pisen los cambios. */
  updatedAt: string;
  /** Se publicó y después se retiró: el link ya no muestra nada. */
  retired: boolean;
  /** Nombre interno de esta opción, cuando hay varias del mismo mes. */
  label: string | null;
};

/** Una de las opciones de un mismo brochure (mismo tipo o cliente, y mismo mes). */
export type BrochureOption = { id: string; label: string | null; state: "publicado" | "borrador" | "retirado"; models: number; edited: string };
export const OPTION_STATE: Record<BrochureOption["state"], string> = { publicado: "Publicado", borrador: "Borrador", retirado: "Retirado" };
export const optionName = (o: BrochureOption, index: number) => o.label ?? `Opción ${index + 1}`;

const slotSchema = z.object({ assetId: z.string().uuid(), framing: framingSchema }).nullable();

export const builderSchema = z.object({
  items: z
    .array(z.object({ fichaId: z.string().uuid(), featured: z.boolean(), comingSoon: z.boolean(), layout: z.enum(["vertical", "horizontal"]).nullable() }))
    .max(80, "Un brochure puede tener hasta 80 modelos.")
    .refine((items) => new Set(items.map((i) => i.fichaId)).size === items.length, "Hay un modelo repetido."),
  cover: slotSchema,
  back: slotSchema,
  intro: slotSchema,
  index: slotSchema,
  quote: slotSchema,
  texts: z.partialRecord(z.enum(TEXT_KEYS), z.string().trim().max(600, "Uno de los textos es demasiado largo.")),
  stockCutoff: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Revisa la fecha de corte.")]),
  template: z.enum(Object.keys(TEMPLATES) as [TemplateKey, ...TemplateKey[]]),
  accent: z.enum(Object.keys(ACCENTS) as [AccentKey, ...AccentKey[]]),
  titleFont: z.enum(Object.keys(TITLE_FONTS) as [TitleFont, ...TitleFont[]]),
  textFont: z.enum(Object.keys(TEXT_FONTS) as [TextFont, ...TextFont[]]),
  showKicker: z.boolean(),
  showDesigner: z.boolean(),
  music: z.enum(TRACK_KEYS).nullable(),
  quoteEnabled: z.boolean(),
  quoteText: z.string().trim().max(400, "La cita es demasiado larga."),
  quoteAuthor: z.string().trim().max(120),
});

export function isComplete(f: FichaView): boolean {
  return missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null }).length === 0;
}

/** Imagen para la vista previa del armado: usa la versión liviana. */
function img(a: AssetView | null): PageImage | null {
  return a ? { printUrl: a.screenUrl, screenUrl: a.screenUrl, width: a.width, height: a.height } : null;
}

/**
 * Arma el brochure con lo que se está editando, igual que lo arma el servidor al guardarlo.
 * `slotImages` son las fotos que se pueden elegir para portada, introducción e índice (por id).
 */
export function assemble(meta: BrochureMeta, settings: BrochureSettings, fichas: Map<string, FichaView>, slotImages: Map<string, AssetView>, s: BuilderState): BrochureData {
  const models: BrochureModel[] = s.items.flatMap((item) => {
    const f = fichas.get(item.fichaId);
    if (!f) return [];
    return [
      {
        fichaId: f.id,
        name: f.name,
        variant: f.variant,
        brand: f.brand,
        brandLogo: img(f.brandLogo),
        category: f.category,
        designer: f.designer,
        body: f.body,
        ambient: img(f.photos.ambiente),
        framing: f.framing,
        formats: Object.fromEntries(PHOTO_FORMATS.map((k) => [k, { image: img(f.formats[k].photo), framing: f.formats[k].framing }])),
        dimension: img(f.photos.dibujo),
        product: img(f.photos.producto),
        featured: item.featured,
        comingSoon: item.comingSoon,
        layout: item.layout,
      },
    ];
  });
  const choice = (c: SlotChoice): PhotoChoice => {
    const image = c ? img(slotImages.get(c.assetId) ?? null) : null;
    return image && c ? { image, framing: c.framing } : null;
  };
  return {
    id: meta.id,
    slug: meta.slug,
    kind: meta.kind,
    category: meta.category,
    clientName: meta.clientName,
    period: meta.period,
    stockCutoff: s.stockCutoff || null,
    template: s.template,
    accent: s.accent,
    titleFont: s.titleFont,
    textFont: s.textFont,
    showKicker: s.showKicker,
    showDesigner: s.showDesigner,
    music: s.music,
    quote: s.quoteEnabled && s.quoteText.trim() ? { text: s.quoteText.trim(), author: s.quoteAuthor.trim() || null } : null,
    settings,
    texts: resolveTexts(meta, settings, s.texts),
    models,
    cover: choice(s.cover),
    back: choice(s.back),
    intro: choice(s.intro),
    index: choice(s.index),
    quotePhoto: choice(s.quote),
  };
}

/** Texto para una dirección web: "Diseño Bogotá" → "diseno-bogota". */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

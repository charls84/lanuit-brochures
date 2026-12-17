import { SEED_SETTINGS } from "@/features/fichas/seed-data";
import type { PageSlot } from "@/lib/images/sizes";
import { periodLabel, typesOf, withMonth } from "./pages";
import type { BrochureData, BrochureSettings, BrochureTitles, PageTexts } from "./types";

/**
 * Textos de las páginas fijas (portada, introducción, índice y contraportada).
 * Cada uno tiene un predeterminado, que se edita en Ajustes, y cada brochure puede cambiarlo solo para él.
 */
export const TEXT_KEYS = ["coverTitle", "coverMonth", "tagline", "introTitle", "introText", "availabilityNote", "indexTitle", "closing", "web", "whatsapp", "instagram"] as const satisfies readonly (keyof PageTexts)[];
export type TextKey = (typeof TEXT_KEYS)[number];
/** Solo los textos que el brochure cambió. Vacío ("") = no se muestra, salvo en los títulos obligatorios. */
export type TextOverrides = Partial<Record<TextKey, string>>;

type TextInfo = {
  page: PageSlot;
  label: string;
  /** Más largo que esto puede no caber: se avisa. */
  fits: number;
  max: number;
  long?: boolean;
  /** Sin texto se usa el predeterminado, en vez de no mostrar nada. */
  required?: boolean;
};

export const TEXT_INFO: Record<TextKey, TextInfo> = {
  coverTitle: { page: "cover", label: "Título", fits: 60, max: 120, required: true },
  coverMonth: { page: "cover", label: "Línea del mes", fits: 40, max: 80 },
  tagline: { page: "cover", label: "Lema, bajo el logo", fits: 45, max: 60 },
  introTitle: { page: "intro", label: "Título", fits: 50, max: 90, required: true },
  introText: { page: "intro", label: "Texto", fits: 240, max: 500, long: true },
  availabilityNote: { page: "intro", label: "Nota de disponibilidad", fits: 85, max: 160 },
  indexTitle: { page: "index", label: "Título", fits: 32, max: 60, required: true },
  closing: { page: "back", label: "Frase de cierre", fits: 110, max: 160 },
  web: { page: "back", label: "Sitio web", fits: 45, max: 80 },
  whatsapp: { page: "back", label: "WhatsApp", fits: 30, max: 30 },
  instagram: { page: "back", label: "Instagram", fits: 35, max: 40 },
};

/** Tipos con título propio: los cuatro de luminaria, los que llevan varios y los brochures de cliente. */
export const TITLE_KINDS = ["apliques", "piso", "mesa", "descolgadas", "varios", "seleccion"] as const;
export const TITLE_KIND_LABELS: Record<(typeof TITLE_KINDS)[number], string> = { apliques: "Apliques", piso: "Piso", mesa: "Mesa", descolgadas: "Descolgadas", varios: "Varios tipos", seleccion: "De un cliente" };

export const SEED_TITLES: BrochureTitles = {
  cover: { apliques: "Stock apliques decorativos", piso: "Stock lámparas de piso", mesa: "Stock lámparas de mesa", descolgadas: "Stock lámparas descolgadas", varios: "Stock de iluminación decorativa", seleccion: "Selección para {cliente}" },
  index: { apliques: "Apliques", piso: "Piso", mesa: "Mesa", descolgadas: "Descolgadas", varios: "Modelos", seleccion: "Selección" },
};

type Subject = Pick<BrochureData, "kind" | "category" | "clientName" | "period">;

/** Los textos predeterminados de un brochure, según su tipo, su cliente y su mes. */
export function defaultTexts(b: Subject, settings: BrochureSettings): PageTexts {
  const kind = b.kind === "demanda" ? "seleccion" : typesOf(b.category).length > 1 ? "varios" : b.category;
  const title = (from: keyof BrochureTitles) => (settings.titles?.[from][kind] || SEED_TITLES[from][kind] || kind).replaceAll("{cliente}", b.clientName ?? "el cliente");
  return {
    coverTitle: title("cover"),
    coverMonth: periodLabel(b.period),
    tagline: settings.tagline,
    introTitle: settings.introTitle,
    introText: settings.introText,
    availabilityNote: settings.availabilityNote,
    indexTitle: title("index"),
    closing: settings.closing ?? "",
    web: settings.web,
    whatsapp: settings.whatsapp,
    instagram: settings.instagram,
  };
}

export function resolveTexts(b: Subject, settings: BrochureSettings, overrides: TextOverrides | null | undefined): PageTexts {
  const texts = defaultTexts(b, settings);
  for (const key of TEXT_KEYS) {
    const own = overrides?.[key];
    if (own !== undefined && (own.trim() || !TEXT_INFO[key].required)) texts[key] = own.trim();
  }
  return texts;
}

/** Los textos con los que se arma un brochure. Las versiones publicadas antes de poder ajustarlos usan los predeterminados de entonces. */
export function textsOf(b: BrochureData): PageTexts {
  return b.texts ?? defaultTexts(b, b.settings);
}

/** Cómo se llama un brochure en listas, en el link y en el archivo PDF: el título de su portada y su mes, si tiene. */
export function brochureName(b: BrochureData): string {
  return withMonth(textsOf(b).coverTitle, b.period);
}

/** Los textos que una versión tenía cambiados frente a sus predeterminados. */
export function overridesOf(b: BrochureData): TextOverrides {
  const base = defaultTexts(b, b.settings);
  const texts = textsOf(b);
  return Object.fromEntries(TEXT_KEYS.filter((k) => texts[k] !== base[k]).map((k) => [k, texts[k]]));
}

/**
 * Textos que pasan a una copia o a un brochure corregido. La línea del mes no pasa si cambia el mes,
 * ni el título si nombra a un cliente que ya no es.
 */
export function carryOver(overrides: TextOverrides | null, from: Subject, to: Subject): TextOverrides | null {
  if (!overrides) return null;
  const next = { ...overrides };
  if (from.period !== to.period) delete next.coverMonth;
  if (from.clientName && from.clientName !== to.clientName) {
    for (const key of TEXT_KEYS) if (next[key]?.toLowerCase().includes(from.clientName.toLowerCase())) delete next[key];
  }
  return Object.keys(next).length ? next : null;
}

type SettingsRow = { introTitle: string | null; introText: string | null; tagline: string | null; web: string | null; whatsapp: string | null; instagram: string | null; availabilityNote: string | null; titles: BrochureTitles | null; closing: string | null };

/** Datos de La Nuit guardados en Ajustes, completados con los iniciales. */
export function settingsFrom(row: Partial<SettingsRow> | null | undefined): Omit<BrochureSettings, "logo"> & { titles: BrochureTitles; closing: string } {
  return {
    introTitle: row?.introTitle ?? SEED_SETTINGS.introTitle,
    introText: row?.introText ?? SEED_SETTINGS.introText,
    tagline: row?.tagline ?? SEED_SETTINGS.tagline,
    web: row?.web ?? SEED_SETTINGS.web,
    whatsapp: row?.whatsapp ?? SEED_SETTINGS.whatsapp,
    instagram: row?.instagram ?? SEED_SETTINGS.instagram,
    availabilityNote: row?.availabilityNote ?? SEED_SETTINGS.availabilityNote,
    titles: { cover: { ...SEED_TITLES.cover, ...row?.titles?.cover }, index: { ...SEED_TITLES.index, ...row?.titles?.index } },
    closing: row?.closing ?? "",
  };
}

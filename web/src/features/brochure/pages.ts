import { CATEGORIES } from "@/lib/db/schema";
import { CENTER, type PhotoFormat } from "@/lib/images/sizes";
import type { BrochureData, BrochureModel, PhotoChoice } from "./types";

/**
 * Arma la lista de páginas del brochure con su numeración. El índice sale de aquí,
 * así que siempre coincide con las páginas reales (el brochure de noviembre tenía el índice corrido).
 */
/** Un renglón del índice: un modelo, o el nombre del tipo cuando el brochure lleva varios. */
export type IndexRow = { name: string; page: number } | { heading: string };

export type Page =
  | { type: "cover"; photo: PhotoChoice }
  | { type: "intro"; number: number; photo: PhotoChoice; brands: { name: string; logo: BrochureModel["brandLogo"] }[] }
  | { type: "index"; number: number; photo: PhotoChoice; rows: IndexRow[] }
  | { type: "featured"; number: number; model: BrochureModel }
  | { type: "model"; number: number; model: BrochureModel }
  | { type: "quote"; number: number; photo: PhotoChoice }
  | { type: "back"; photo: PhotoChoice };

export const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function parseDate(value: string): { y: number; m: number; d: number } {
  const [y, m, d] = value.split("-").map(Number);
  return { y, m, d };
}

/** "Diciembre, 2026". Sin mes, vacío. */
export function periodLabel(period: string | null): string {
  if (!period) return "";
  const { y, m } = parseDate(period);
  const month = MONTHS[m - 1];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)}, ${y}`;
}

/** "1 de diciembre de 2026" */
export function cutoffLabel(date: string): string {
  const { y, m, d } = parseDate(date);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}

/** Primer día del mes siguiente: "2026-12-01" → "2027-01-01". */
export function nextPeriod(period: string): string {
  const { y, m } = parseDate(period);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

/** Nombre del mes con mayúscula: "2027-01-01" → "Enero". */
export function monthName(period: string | null): string {
  if (!period) return "";
  const month = MONTHS[parseDate(period).m - 1];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)}`;
}

/** El mes de hoy en Colombia, como primer día: "2026-12-01". */
export function currentPeriod(): string {
  return `${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit" }).format(new Date())}-01`;
}

/** Un título con su mes, si lo tiene: "Stock lámparas de mesa · Enero, 2027". */
export const withMonth = (title: string, period: string | null) => [title, periodLabel(period)].filter(Boolean).join(" · ");

type Category = (typeof CATEGORIES)[number];
/** Los tipos de luminaria de un brochure mensual: "apliques+mesa" → ["apliques", "mesa"]. */
export const typesOf = (category: string): Category[] => CATEGORIES.filter((c) => category.split("+").includes(c));
/** Une los tipos siempre en el mismo orden, para reconocer dos brochures iguales. */
export const joinTypes = (types: string[]): string => CATEGORIES.filter((c) => types.includes(c)).join("+");

/** Nombre corto de un brochure por su tipo o su cliente, sin mirar los textos que se hayan cambiado. */
export function coverLine(b: Pick<BrochureData, "kind" | "category" | "clientName">): string {
  if (b.kind === "demanda") return `Selección para ${b.clientName ?? "el cliente"}`;
  const line: Record<string, string> = {
    apliques: "Stock apliques decorativos",
    piso: "Stock lámparas de piso",
    mesa: "Stock lámparas de mesa",
    descolgadas: "Stock lámparas descolgadas",
  };
  return line[b.category] ?? "Stock de iluminación decorativa";
}

/**
 * Foto por defecto de una página: la del modelo en esa posición (o el último disponible). Si la ficha tiene una hecha
 * para ese formato, esa; si no, la principal.
 */
function defaultPhoto(models: BrochureModel[], position: number, format: PhotoFormat): PhotoChoice {
  const withPhoto = models.filter((m) => m.ambient);
  const model = withPhoto[Math.min(position, withPhoto.length - 1)];
  if (!model?.ambient) return null;
  const own = model.formats?.[format];
  return own?.image ? { image: own.image, framing: own.framing ?? CENTER } : { image: model.ambient, framing: model.framing };
}

/** Filas del índice que caben en una página sin pisar el pie, en todas las plantillas y tipografías, incluso con un título largo. */
export const INDEX_ROWS_PER_PAGE = 16;
/** Un título de tipo ocupa más que un renglón: lleva aire arriba. */
const HEADING_ROWS = 1.6;

const INDEX_GROUPS: Record<string, string> = { apliques: "Apliques", piso: "Piso", mesa: "Mesa", descolgadas: "Descolgadas" };

/** Reparte los renglones en páginas. Un título de tipo nunca queda solo al final de una. */
function splitIndex(rows: IndexRow[]): IndexRow[][] {
  const pages: IndexRow[][] = [[]];
  let used = 0;
  for (const [i, row] of rows.entries()) {
    const cost = "heading" in row ? HEADING_ROWS : 1;
    const next = "heading" in row && i + 1 < rows.length ? 1 : 0;
    if (used + cost + next > INDEX_ROWS_PER_PAGE) {
      pages.push([]);
      used = 0;
    }
    pages[pages.length - 1].push(row);
    used += cost;
  }
  return pages;
}

export function buildPages(b: BrochureData): Page[] {
  const cover = b.cover ?? defaultPhoto(b.models, 0, "completa");
  const pages: Page[] = [{ type: "cover", photo: cover }];

  const brands: { name: string; logo: BrochureModel["brandLogo"] }[] = [];
  for (const m of b.models) if (!brands.some((x) => x.name === m.brand)) brands.push({ name: m.brand, logo: m.brandLogo });
  pages.push({ type: "intro", number: 2, photo: b.intro ?? defaultPhoto(b.models, 1, "vertical"), brands });

  // El índice ocupa tantas páginas como haga falta; los modelos empiezan después. Con varios tipos va agrupado.
  const types = [...new Set(b.models.map((m) => m.category))];
  const groups = types.length > 1 ? types.map((t) => ({ heading: INDEX_GROUPS[t] ?? t, models: b.models.filter((m) => m.category === t) })) : [{ heading: null, models: b.models }];
  const build = (pageOf: (m: BrochureModel) => number) => splitIndex(groups.flatMap((g): IndexRow[] => [...(g.heading ? [{ heading: g.heading }] : []), ...g.models.map((m) => ({ name: modelName(m), page: pageOf(m) }))]));
  const indexPages = build(() => 0).length;

  // Página de cada modelo: un modelo destacado ocupa dos (foto completa + ficha). El índice apunta a la primera.
  let next = 3 + indexPages;
  const first = new Map<BrochureModel, number>();
  const modelPages: Page[] = [];
  for (const model of b.models) {
    first.set(model, next);
    if (model.featured) modelPages.push({ type: "featured", number: next++, model });
    modelPages.push({ type: "model", number: next++, model });
  }
  for (const [i, rows] of build((m) => first.get(m) ?? 0).entries()) {
    // La foto elegida va en la primera página del índice; las siguientes toman la del modelo que sigue.
    pages.push({ type: "index", number: 3 + i, photo: i === 0 ? (b.index ?? defaultPhoto(b.models, 2, "vertical")) : defaultPhoto(b.models, 2 + i, "vertical"), rows });
  }
  pages.push(...modelPages);

  if (b.quote?.text.trim()) pages.push({ type: "quote", number: next++, photo: b.quotePhoto ?? null });
  pages.push({ type: "back", photo: b.back ?? cover });
  return pages;
}

const modelName = (m: BrochureModel) => (m.variant ? `${m.name} ${m.variant}` : m.name);

/** Nombre de una página para listas y vistas previas. */
export function pageLabel(p: Page): string {
  switch (p.type) {
    case "cover":
      return "Portada";
    case "intro":
      return `${p.number} · Introducción`;
    case "index":
      return `${p.number} · Índice`;
    case "featured":
      return `${p.number} · ${modelName(p.model)}, foto`;
    case "model":
      return `${p.number} · ${modelName(p.model)}`;
    case "quote":
      return `${p.number} · Cita`;
    case "back":
      return "Contraportada";
  }
}

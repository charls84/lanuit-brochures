import type { BrochureData, BrochureModel, PhotoChoice } from "./types";

/**
 * Arma la lista de páginas del brochure con su numeración. El índice sale de aquí,
 * así que siempre coincide con las páginas reales (el brochure de noviembre tenía el índice corrido).
 */
export type Page =
  | { type: "cover"; photo: PhotoChoice }
  | { type: "intro"; number: number; photo: PhotoChoice; brands: { name: string; logo: BrochureModel["brandLogo"] }[] }
  | { type: "index"; number: number; photo: PhotoChoice; entries: { name: string; page: number }[] }
  | { type: "featured"; number: number; model: BrochureModel }
  | { type: "model"; number: number; model: BrochureModel }
  | { type: "quote"; number: number; photo: PhotoChoice }
  | { type: "back"; photo: PhotoChoice };

export const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function parseDate(value: string): { y: number; m: number; d: number } {
  const [y, m, d] = value.split("-").map(Number);
  return { y, m, d };
}

/** "Diciembre, 2026" */
export function periodLabel(period: string): string {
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
export function monthName(period: string): string {
  const month = MONTHS[parseDate(period).m - 1];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)}`;
}

/** Nombre corto de un brochure por su tipo o su cliente, sin mirar los textos que se hayan cambiado. */
export function coverLine(b: Pick<BrochureData, "kind" | "category" | "clientName">): string {
  if (b.kind === "demanda") return `Selección para ${b.clientName ?? "el cliente"}`;
  const line: Record<string, string> = {
    apliques: "Stock apliques decorativos",
    piso: "Stock lámparas de piso",
    mesa: "Stock lámparas de mesa",
    descolgadas: "Stock lámparas descolgadas",
  };
  return line[b.category] ?? `Stock ${b.category}`;
}

/** Foto por defecto: la del modelo en esa posición (o el último disponible). */
function defaultPhoto(models: BrochureModel[], position: number): PhotoChoice {
  const withPhoto = models.filter((m) => m.ambient);
  const model = withPhoto[Math.min(position, withPhoto.length - 1)];
  return model?.ambient ? { image: model.ambient, framing: model.framing } : null;
}

/** Filas del índice que caben en una página sin pisar el pie, en todas las plantillas y tipografías, incluso con un título largo. */
export const INDEX_ROWS_PER_PAGE = 16;

export function buildPages(b: BrochureData): Page[] {
  const cover = b.cover ?? defaultPhoto(b.models, 0);
  const pages: Page[] = [{ type: "cover", photo: cover }];

  const brands: { name: string; logo: BrochureModel["brandLogo"] }[] = [];
  for (const m of b.models) if (!brands.some((x) => x.name === m.brand)) brands.push({ name: m.brand, logo: m.brandLogo });
  pages.push({ type: "intro", number: 2, photo: b.intro ?? defaultPhoto(b.models, 1), brands });

  // Página de cada modelo: un modelo destacado ocupa dos (foto completa + ficha). El índice apunta a la primera.
  // El índice ocupa tantas páginas como haga falta; los modelos empiezan después.
  const indexPages = Math.max(1, Math.ceil(b.models.length / INDEX_ROWS_PER_PAGE));
  let next = 3 + indexPages;
  const entries: { name: string; page: number }[] = [];
  const modelPages: Page[] = [];
  for (const model of b.models) {
    entries.push({ name: model.variant ? `${model.name} ${model.variant}` : model.name, page: next });
    if (model.featured) modelPages.push({ type: "featured", number: next++, model });
    modelPages.push({ type: "model", number: next++, model });
  }
  for (let i = 0; i < indexPages; i++) {
    pages.push({
      type: "index",
      number: 3 + i,
      // La foto elegida va en la primera página del índice; las siguientes toman la del modelo que sigue.
      photo: i === 0 ? (b.index ?? defaultPhoto(b.models, 2)) : defaultPhoto(b.models, 2 + i),
      entries: entries.slice(i * INDEX_ROWS_PER_PAGE, (i + 1) * INDEX_ROWS_PER_PAGE),
    });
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

/** Encuadre de la foto en la página del modelo: Revista puede tener el suyo. */
export function modelFraming(model: Pick<BrochureModel, "framing" | "framingRevista">, template: string): BrochureModel["framing"] {
  return (template === "revista" ? model.framingRevista : null) ?? model.framing;
}

export function orientation(model: BrochureModel): "vertical" | "horizontal" {
  const w = model.ambient?.width ?? 0;
  const h = model.ambient?.height ?? 0;
  return w > h ? "horizontal" : "vertical";
}

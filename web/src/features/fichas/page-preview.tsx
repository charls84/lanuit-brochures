import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { COMBOS, type ComboKey } from "@/features/brochure/fonts";
import type { TemplateKey } from "@/features/brochure/look";
import type { BrochureData, BrochureModel, PageImage } from "@/features/brochure/types";
import type { AssetView } from "./data";

export function toPageImage(a: AssetView | null): PageImage | null {
  return a ? { printUrl: a.printUrl, screenUrl: a.screenUrl, width: a.width, height: a.height } : null;
}

/**
 * La página del modelo tal como sale en el brochure con los datos que se están editando.
 * El número de página es de muestra: en cada brochure cambia.
 */
export function PagePreview({
  model,
  category,
  showExtras,
  template = "galeria",
  combo = "clasica",
  featured = false,
  full = false,
}: {
  model: BrochureModel;
  category: string;
  showExtras: boolean;
  /** Simulación: la plantilla y la tipografía reales se eligen en cada brochure. */
  template?: TemplateKey;
  combo?: ComboKey;
  /** La página completa de un modelo destacado, en vez de la suya. */
  featured?: boolean;
  /** Con la foto en la resolución del PDF, para revisar su calidad de cerca. */
  full?: boolean;
}) {
  const b: BrochureData = {
    id: "vista-previa",
    slug: "vista-previa",
    kind: "mensual",
    category,
    clientName: null,
    period: "2026-01-01",
    stockCutoff: null,
    template,
    accent: "dorado",
    titleFont: COMBOS[combo].title,
    textFont: COMBOS[combo].text,
    showKicker: showExtras,
    showDesigner: showExtras,
    quote: null,
    settings: { introTitle: "", introText: "", tagline: "", web: "", whatsapp: "", instagram: "", availabilityNote: "", logo: null },
    models: [model],
    cover: null,
    intro: null,
    index: null,
  };
  return (
    <BrochureFrame b={b}>
      <PageView page={{ type: featured ? "featured" : "model", number: 4, model }} b={b} mode={full ? "print" : "screen"} />
    </BrochureFrame>
  );
}

import { PageView } from "@/features/brochure/brochure-pages";
import { brochureFontClasses } from "@/features/brochure/fonts";
import type { BrochureData, BrochureModel, PageImage } from "@/features/brochure/types";
import type { AssetView } from "./data";

export function toPageImage(a: AssetView | null): PageImage | null {
  return a ? { printUrl: a.screenUrl, screenUrl: a.screenUrl, width: a.width, height: a.height } : null;
}

/**
 * La página del modelo tal como sale en el brochure (plantilla Galería), con los datos que se están editando.
 * El número de página es de muestra: en cada brochure cambia.
 */
export function PagePreview({ model, category, showExtras }: { model: BrochureModel; category: string; showExtras: boolean }) {
  const b: BrochureData = {
    id: "vista-previa",
    slug: "vista-previa",
    kind: "mensual",
    category,
    clientName: null,
    period: "2026-01-01",
    stockCutoff: null,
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
    <div className={`brochure ${brochureFontClasses}`}>
      <PageView page={{ type: "model", number: 4, model }} b={b} mode="screen" />
    </div>
  );
}

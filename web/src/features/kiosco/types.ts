import type { BrochureData } from "@/features/brochure/types";

/** Un brochure tal como lo muestra el kiosco del inicio. */
export type KioskItem = {
  id: string;
  slug: string;
  title: string;
  periodLabel: string;
  /** "Editado el 14 de diciembre", calculado en el servidor (hora de Colombia). */
  edited: string;
  models: number;
  /** publicado: los clientes ven lo último guardado; cambios: hay cambios que aún no ven; borrador: nunca publicado. */
  status: "publicado" | "cambios" | "borrador";
  data: BrochureData;
};

export type FichasSummary = { total: number; incomplete: number; small: number };

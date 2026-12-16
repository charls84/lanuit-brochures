import type { BrochureData } from "@/features/brochure/types";

/** Un brochure tal como lo muestra el kiosco del inicio. */
export type KioskItem = {
  id: string;
  slug: string;
  title: string;
  periodLabel: string;
  /** Nombre interno de la opción, cuando hay varias del mismo mes. */
  label?: string | null;
  /** "Editado el 14 de diciembre", calculado en el servidor (hora de Colombia). */
  edited: string;
  models: number;
  /** publicado: los clientes ven lo último; cambios: hay cambios que aún no ven; borrador: nunca publicado; retirado: su link ya no muestra nada. */
  status: "publicado" | "cambios" | "borrador" | "retirado";
  data: BrochureData;
};

/** El link para clientes funciona. */
export const isLive = (status: KioskItem["status"]) => status === "publicado" || status === "cambios";

export type FichasSummary = { total: number; incomplete: number; small: number };

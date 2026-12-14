/**
 * Datos de la fase 1: los 5 modelos del brochure de apliques de noviembre y los datos fijos de La Nuit.
 * Textos, marcas y diseñadores tomados del brochure real. Las fotos se suben desde la aplicación.
 */
export const SEED_SETTINGS = {
  introTitle: "La iluminación como elemento arquitectónico",
  introText:
    "Una selección de firmas internacionales que entienden la iluminación como material constructivo, intangible y esencial del diseño.",
  tagline: "INSPIRA · ILUMINA · TRANSFORMA",
  web: "www.lanuit.net.co",
  whatsapp: "+57 313 807 9027",
  instagram: "@lanuit.co",
  availabilityNote: "Sujeto a disponibilidad.",
};

export const SEED_FICHAS = [
  {
    name: "Invisible",
    brand: "LedsC4",
    designer: "Francesc Vilaró",
    body: "Francesc Vilaró se inspiró en la serie Mobiles del escultor Alexander Calder para crear la colección, con el objetivo de lograr un equilibrio entre las líneas que conforman la estructura y sus contrapesos.",
  },
  {
    name: "Tolomeo",
    brand: "Artemide",
    designer: "Michele De Lucchi y Giancarlo Fassina",
    body: "Diseñada por Michele De Lucchi y Giancarlo Fassina, Tolomeo es un clásico del diseño italiano que combina precisión y movimiento. Su versión basculante conserva su icónico sistema articulado y proyecta una luz suave que acompaña el espacio.",
  },
  {
    name: "Impulse",
    brand: "Modular",
    designer: "Maarten De Ceulaer",
    body: "Una luminaria escultórica, diseñada por Maarten De Ceulaer, que combina geometría minimalista y luz indirecta, creando un halo cálido que transforma la pared en una composición de luz y sombra.",
  },
  {
    name: "Cabildo",
    brand: "Artemide",
    designer: null,
    body: "La luz recorre su silueta y la convierte en un anillo luminoso, donde la forma cobra vida y se vuelve protagonista.",
  },
  {
    name: "Gamma",
    brand: "LedsC4",
    designer: null,
    body: "Gamma es una luminaria de pared diseñada para quienes buscan sofisticación sin renunciar a la funcionalidad. Con una estética elegante y discreta, destaca por su silueta delgada y acabados refinados.",
  },
] as const;

export const SEED_BROCHURE = {
  slug: "stock-apliques-diciembre-2026",
  kind: "mensual" as const,
  category: "apliques",
  period: "2026-12-01",
  stockCutoff: "2026-12-01",
};

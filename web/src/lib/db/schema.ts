import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { PHOTO_FORMATS } from "../images/sizes";

/** Encuadre de una foto: punto que queda a la vista (x, y en %) y acercamiento. */
export type Framing = { x: number; y: number; zoom: number };

/** Versiones derivadas de una imagen: una para el PDF y otra para el link. */
export type AssetVariants = { print?: string; screen?: string };

export const ASSET_KINDS = ["ambiente", "dibujo", "producto", "logo", "portada", "pdf", "preview"] as const;
export const CATEGORIES = ["apliques", "piso", "mesa", "descolgadas"] as const;
export const BROCHURE_KINDS = ["mensual", "demanda"] as const;
export const BROCHURE_STATUSES = ["borrador", "en_revision", "aprobado", "publicado"] as const;

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind", { enum: ASSET_KINDS }).notNull(),
    url: text("url").notNull(),
    variants: jsonb("variants").$type<AssetVariants>().notNull().default({}),
    width: integer("width"),
    height: integer("height"),
    bytes: integer("bytes"),
    mime: text("mime"),
    createdAt: createdAt(),
  },
  (t) => [check("assets_kind_check", sql`${t.kind} in ('ambiente','dibujo','producto','logo','portada','pdf','preview')`)],
);

export const brands = pgTable("brands", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  logoAssetId: uuid("logo_asset_id").references(() => assets.id),
});

export const fichas = pgTable(
  "fichas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    variant: text("variant"),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id),
    designer: text("designer"),
    category: text("category", { enum: CATEGORIES }).notNull(),
    body: text("body").notNull().default(""),
    ambientAssetId: uuid("ambient_asset_id").references(() => assets.id),
    ambientFraming: jsonb("ambient_framing").$type<Framing>().notNull().default({ x: 50, y: 50, zoom: 1 }),
    /** En desuso desde la migración 0009: el encuadre de cada formato está en ficha_photos. */
    ambientFramingRevista: jsonb("ambient_framing_revista").$type<Framing>(),
    dimensionAssetId: uuid("dimension_asset_id").references(() => assets.id),
    productAssetId: uuid("product_asset_id").references(() => assets.id),
    inventoryCodes: text("inventory_codes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  // La orientación (vertical u horizontal) se calcula de las medidas de la foto de ambiente; no se guarda.
  (t) => [check("fichas_category_check", sql`${t.category} in ('apliques','piso','mesa','descolgadas')`)],
);

/**
 * Fotos de una ficha hechas para un formato (vertical, alta, horizontal o página completa). Sin foto, la fila guarda
 * solo el encuadre con que la principal se usa en ese formato.
 */
export const fichaPhotos = pgTable(
  "ficha_photos",
  {
    fichaId: uuid("ficha_id")
      .notNull()
      .references(() => fichas.id, { onDelete: "cascade" }),
    format: text("format", { enum: PHOTO_FORMATS }).notNull(),
    assetId: uuid("asset_id").references(() => assets.id),
    framing: jsonb("framing").$type<Framing>(),
  },
  (t) => [primaryKey({ columns: [t.fichaId, t.format] }), check("ficha_photos_format_check", sql`${t.format} in ('vertical','alta','horizontal','completa')`)],
);

/** Fila única con los datos fijos de La Nuit. */
export const settings = pgTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    introTitle: text("intro_title"),
    introText: text("intro_text"),
    tagline: text("tagline"),
    web: text("web"),
    whatsapp: text("whatsapp"),
    instagram: text("instagram"),
    availabilityNote: text("availability_note"),
    /** Títulos predeterminados de portada e índice por tipo de brochure. */
    titles: jsonb("titles").$type<{ cover: Record<string, string>; index: Record<string, string> }>(),
    /** Frase de cierre de la contraportada. */
    closing: text("closing"),
    logoAssetId: uuid("logo_asset_id").references(() => assets.id),
    updatedAt: updatedAt(),
  },
  (t) => [check("settings_single_row", sql`${t.id} = 1`)],
);

export const brochures = pgTable(
  "brochures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    kind: text("kind", { enum: BROCHURE_KINDS }).notNull(),
    /** Tipo de luminaria, o varios unidos con + ("apliques+mesa"). En los de cliente, "seleccion". */
    category: text("category").notNull(),
    clientName: text("client_name"),
    /** Primer día del mes del brochure. Vacío: va sin fecha. */
    period: date("period"),
    status: text("status", { enum: BROCHURE_STATUSES }).notNull().default("borrador"),
    template: text("template").notNull().default("galeria"),
    accent: text("accent").notNull().default("dorado"),
    titleFont: text("title_font").notNull().default("Playfair Display"),
    textFont: text("text_font").notNull().default("Source Serif 4"),
    showKicker: boolean("show_kicker").notNull().default(false),
    showDesigner: boolean("show_designer").notNull().default(false),
    quoteEnabled: boolean("quote_enabled").notNull().default(false),
    quoteText: text("quote_text"),
    quoteAuthor: text("quote_author"),
    stockCutoff: date("stock_cutoff"),
    /** Música de fondo al hojear (clave de `features/brochure/music.ts`). Vacía: sin música. */
    music: text("music").default("romantic-02"),
    coverAssetId: uuid("cover_asset_id").references(() => assets.id),
    coverFraming: jsonb("cover_framing").$type<Framing>(),
    introAssetId: uuid("intro_asset_id").references(() => assets.id),
    introFraming: jsonb("intro_framing").$type<Framing>(),
    indexAssetId: uuid("index_asset_id").references(() => assets.id),
    indexFraming: jsonb("index_framing").$type<Framing>(),
    /** Contraportada: si está vacía, repite la foto de la portada. */
    backAssetId: uuid("back_asset_id").references(() => assets.id),
    backFraming: jsonb("back_framing").$type<Framing>(),
    /** Foto de fondo de la página de la cita. Vacía: la cita va sobre el fondo de la plantilla. */
    quoteAssetId: uuid("quote_asset_id").references(() => assets.id),
    quoteFraming: jsonb("quote_framing").$type<Framing>(),
    /** Textos de las páginas que este brochure cambió; lo demás usa los predeterminados de Ajustes. */
    texts: jsonb("texts").$type<Record<string, string>>(),
    /** Copia de los datos fijos al publicar: un brochure publicado no cambia. */
    settingsSnapshot: jsonb("settings_snapshot"),
    pdfAssetId: uuid("pdf_asset_id").references(() => assets.id),
    previewAssetId: uuid("preview_asset_id").references(() => assets.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Nombre interno para distinguir varias opciones del mismo mes ("Opción 2"). Los clientes no lo ven. */
    label: text("label"),
    /** Con fecha: el link y el PDF dejaron de estar disponibles. Publicar de nuevo lo borra. */
    retiredAt: timestamp("retired_at", { withTimezone: true }),
  },
  (t) => [
    check("brochures_kind_check", sql`${t.kind} in ('mensual','demanda')`),
    check("brochures_status_check", sql`${t.status} in ('borrador','en_revision','aprobado','publicado')`),
  ],
);

export const brochureItems = pgTable(
  "brochure_items",
  {
    brochureId: uuid("brochure_id")
      .notNull()
      .references(() => brochures.id, { onDelete: "cascade" }),
    fichaId: uuid("ficha_id")
      .notNull()
      .references(() => fichas.id),
    position: integer("position").notNull(),
    /** Página completa con la foto antes de la ficha. */
    featured: boolean("featured").notNull().default(false),
    /** "Llega pronto": se marca por brochure, no en la ficha. */
    comingSoon: boolean("coming_soon").notNull().default(false),
    /** Forma de la página (vertical u horizontal). Vacía: la de la foto principal de la ficha. */
    layout: text("layout", { enum: ["vertical", "horizontal"] }),
  },
  (t) => [primaryKey({ columns: [t.brochureId, t.fichaId] }), unique("brochure_items_position").on(t.brochureId, t.position)],
);

/**
 * Versiones publicadas de un brochure. Al publicar se guarda una copia completa (modelos, textos, fotos,
 * diseño y datos de La Nuit): el link y el PDF muestran siempre la última versión, aunque después
 * cambien las fichas o se abra un borrador con cambios.
 */
export const brochureVersions = pgTable(
  "brochure_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brochureId: uuid("brochure_id")
      .notNull()
      .references(() => brochures.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    /** El brochure armado (BrochureData) con las direcciones de las imágenes para el PDF y para el link. */
    snapshot: jsonb("snapshot").notNull(),
    pdfAssetId: uuid("pdf_asset_id").references(() => assets.id),
    previewAssetId: uuid("preview_asset_id").references(() => assets.id),
    publishedBy: text("published_by"),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("brochure_versions_number").on(t.brochureId, t.version)],
);

/**
 * Biblioteca de fotos para portada, contraportada, introducción e índice.
 * Se suben una vez y sirven para cualquier brochure. Quitar una foto de la biblioteca no borra el archivo:
 * las versiones publicadas que la usaron siguen intactas.
 */
export const libraryPhotos = pgTable("library_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  assetId: uuid("asset_id")
    .notNull()
    .unique()
    .references(() => assets.id),
  title: text("title"),
  /** Páginas para las que se clasificó: cover, back, intro, index, quote. Vacío = sin clasificar. */
  pages: jsonb("pages").$type<("cover" | "back" | "intro" | "index" | "quote")[]>().notNull().default([]),
  createdAt: createdAt(),
});

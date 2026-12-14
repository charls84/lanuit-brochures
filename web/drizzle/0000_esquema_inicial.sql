CREATE TABLE "assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"url" text NOT NULL,
	"variants" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"width" integer,
	"height" integer,
	"bytes" integer,
	"mime" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assets_kind_check" CHECK ("assets"."kind" in ('ambiente','dibujo','producto','logo','portada','pdf','preview'))
);
--> statement-breakpoint
CREATE TABLE "brands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"logo_asset_id" uuid,
	CONSTRAINT "brands_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "brochure_items" (
	"brochure_id" uuid NOT NULL,
	"ficha_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"coming_soon" boolean DEFAULT false NOT NULL,
	CONSTRAINT "brochure_items_brochure_id_ficha_id_pk" PRIMARY KEY("brochure_id","ficha_id"),
	CONSTRAINT "brochure_items_position" UNIQUE("brochure_id","position")
);
--> statement-breakpoint
CREATE TABLE "brochures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" text NOT NULL,
	"category" text NOT NULL,
	"client_name" text,
	"period" date NOT NULL,
	"status" text DEFAULT 'borrador' NOT NULL,
	"template" text DEFAULT 'galeria' NOT NULL,
	"accent" text DEFAULT 'dorado' NOT NULL,
	"title_font" text DEFAULT 'Playfair Display' NOT NULL,
	"text_font" text DEFAULT 'Source Serif 4' NOT NULL,
	"show_kicker" boolean DEFAULT false NOT NULL,
	"show_designer" boolean DEFAULT false NOT NULL,
	"quote_enabled" boolean DEFAULT false NOT NULL,
	"quote_text" text,
	"quote_author" text,
	"stock_cutoff" date,
	"cover_asset_id" uuid,
	"cover_framing" jsonb,
	"intro_asset_id" uuid,
	"intro_framing" jsonb,
	"index_asset_id" uuid,
	"index_framing" jsonb,
	"settings_snapshot" jsonb,
	"pdf_asset_id" uuid,
	"preview_asset_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "brochures_slug_unique" UNIQUE("slug"),
	CONSTRAINT "brochures_kind_check" CHECK ("brochures"."kind" in ('mensual','demanda')),
	CONSTRAINT "brochures_status_check" CHECK ("brochures"."status" in ('borrador','en_revision','aprobado','publicado'))
);
--> statement-breakpoint
CREATE TABLE "fichas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"variant" text,
	"brand_id" uuid NOT NULL,
	"designer" text,
	"category" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"ambient_asset_id" uuid,
	"ambient_framing" jsonb DEFAULT '{"x":50,"y":50,"zoom":1}'::jsonb NOT NULL,
	"dimension_asset_id" uuid,
	"product_asset_id" uuid,
	"inventory_codes" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fichas_category_check" CHECK ("fichas"."category" in ('apliques','piso','mesa','descolgadas'))
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"intro_title" text,
	"intro_text" text,
	"tagline" text,
	"web" text,
	"whatsapp" text,
	"instagram" text,
	"availability_note" text,
	"logo_asset_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "settings_single_row" CHECK ("settings"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "brands" ADD CONSTRAINT "brands_logo_asset_id_assets_id_fk" FOREIGN KEY ("logo_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochure_items" ADD CONSTRAINT "brochure_items_brochure_id_brochures_id_fk" FOREIGN KEY ("brochure_id") REFERENCES "public"."brochures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochure_items" ADD CONSTRAINT "brochure_items_ficha_id_fichas_id_fk" FOREIGN KEY ("ficha_id") REFERENCES "public"."fichas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochures" ADD CONSTRAINT "brochures_cover_asset_id_assets_id_fk" FOREIGN KEY ("cover_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochures" ADD CONSTRAINT "brochures_intro_asset_id_assets_id_fk" FOREIGN KEY ("intro_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochures" ADD CONSTRAINT "brochures_index_asset_id_assets_id_fk" FOREIGN KEY ("index_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochures" ADD CONSTRAINT "brochures_pdf_asset_id_assets_id_fk" FOREIGN KEY ("pdf_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochures" ADD CONSTRAINT "brochures_preview_asset_id_assets_id_fk" FOREIGN KEY ("preview_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fichas" ADD CONSTRAINT "fichas_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fichas" ADD CONSTRAINT "fichas_ambient_asset_id_assets_id_fk" FOREIGN KEY ("ambient_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fichas" ADD CONSTRAINT "fichas_dimension_asset_id_assets_id_fk" FOREIGN KEY ("dimension_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fichas" ADD CONSTRAINT "fichas_product_asset_id_assets_id_fk" FOREIGN KEY ("product_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_logo_asset_id_assets_id_fk" FOREIGN KEY ("logo_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;
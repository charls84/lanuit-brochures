CREATE TABLE "ficha_photos" (
	"ficha_id" uuid NOT NULL,
	"format" text NOT NULL,
	"asset_id" uuid,
	"framing" jsonb,
	CONSTRAINT "ficha_photos_ficha_id_format_pk" PRIMARY KEY("ficha_id","format"),
	CONSTRAINT "ficha_photos_format_check" CHECK ("ficha_photos"."format" in ('vertical','alta','horizontal','completa'))
);
--> statement-breakpoint
ALTER TABLE "ficha_photos" ADD CONSTRAINT "ficha_photos_ficha_id_fichas_id_fk" FOREIGN KEY ("ficha_id") REFERENCES "public"."fichas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ficha_photos" ADD CONSTRAINT "ficha_photos_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
INSERT INTO "ficha_photos" ("ficha_id", "format", "framing") SELECT "id", 'alta', "ambient_framing_revista" FROM "fichas" WHERE "ambient_framing_revista" IS NOT NULL;

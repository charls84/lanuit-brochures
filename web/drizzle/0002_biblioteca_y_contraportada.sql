CREATE TABLE "library_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asset_id" uuid NOT NULL,
	"title" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_photos_asset_id_unique" UNIQUE("asset_id")
);
--> statement-breakpoint
ALTER TABLE "brochures" ADD COLUMN "back_asset_id" uuid;--> statement-breakpoint
ALTER TABLE "brochures" ADD COLUMN "back_framing" jsonb;--> statement-breakpoint
ALTER TABLE "library_photos" ADD CONSTRAINT "library_photos_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brochures" ADD CONSTRAINT "brochures_back_asset_id_assets_id_fk" FOREIGN KEY ("back_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "brochures" ADD COLUMN "quote_asset_id" uuid;--> statement-breakpoint
ALTER TABLE "brochures" ADD COLUMN "quote_framing" jsonb;--> statement-breakpoint
ALTER TABLE "brochures" ADD CONSTRAINT "brochures_quote_asset_id_assets_id_fk" FOREIGN KEY ("quote_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;
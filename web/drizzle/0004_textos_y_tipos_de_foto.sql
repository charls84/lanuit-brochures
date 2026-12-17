ALTER TABLE "brochures" ADD COLUMN "texts" jsonb;--> statement-breakpoint
ALTER TABLE "library_photos" ADD COLUMN "pages" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "titles" jsonb;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "closing" text;--> statement-breakpoint
UPDATE "library_photos" SET "pages" = '["cover"]'::jsonb WHERE "title" ILIKE 'portada %';

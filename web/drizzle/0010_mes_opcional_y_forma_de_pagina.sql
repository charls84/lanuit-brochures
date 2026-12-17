ALTER TABLE "brochures" ALTER COLUMN "period" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "brochure_items" ADD COLUMN "layout" text;
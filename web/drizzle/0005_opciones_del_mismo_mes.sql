ALTER TABLE "brochures" ADD COLUMN "label" text;--> statement-breakpoint
UPDATE "brochures" b SET "label" = 'Opción ' || x.n FROM (
	SELECT "id",
		row_number() OVER (PARTITION BY "kind", "category", lower(coalesce("client_name", '')), "period" ORDER BY "created_at") AS n,
		count(*) OVER (PARTITION BY "kind", "category", lower(coalesce("client_name", '')), "period") AS total
	FROM "brochures"
) x WHERE x."id" = b."id" AND x.total > 1;
--> statement-breakpoint
UPDATE "library_photos" SET "title" = replace("title", ' · Canva (provisional)', '') WHERE "title" LIKE '% · Canva (provisional)';

import { defineConfig } from "drizzle-kit";

// Solo se usa para generar migraciones (no necesita conexión a la base de datos).
// Las migraciones se aplican en el build de Vercel con scripts/migrate.mjs.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "" },
});

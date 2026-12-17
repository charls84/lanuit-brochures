// Aplica las migraciones de ./drizzle antes del build.
//
// - Staging: solo los despliegues de la rama `staging` (usan lanuit-staging). Otras ramas de prueba
//   comparten esa base, así que no deben cambiarle el esquema.
// - Producción: los despliegues de producción (rama `main`, usan lanuit-prod).
// - En el computador y en cualquier otro caso no hace nada.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const env = process.env.VERCEL_ENV;
const branch = process.env.VERCEL_GIT_COMMIT_REF;
const target = env === "production" ? "producción" : env === "preview" && branch === "staging" ? "staging" : null;

if (!target) {
  console.log(`[migraciones] Ambiente "${env ?? "local"}"${branch ? `, rama "${branch}"` : ""}: no se aplican migraciones.`);
  process.exit(0);
}

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error(`[migraciones] Falta DATABASE_URL_UNPOOLED. Revisa en Vercel que la base de datos de ${target} esté conectada a este ambiente.`);
  process.exit(1);
}

try {
  await migrate(drizzle({ client: neon(url) }), { migrationsFolder: "./drizzle" });
  console.log(`[migraciones] Base de datos de ${target} al día.`);
} catch (error) {
  console.error("[migraciones] No se pudieron aplicar las migraciones:", error);
  process.exit(1);
}

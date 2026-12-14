// Aplica las migraciones de ./drizzle antes del build.
//
// Fase 1: solo corre en los despliegues de staging (Preview), que usan lanuit-staging.
// En producción y en el computador no hace nada, para que lanuit-prod siga intacta
// hasta que decidamos pasar la aplicación a producción.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const env = process.env.VERCEL_ENV;

if (env !== "preview") {
  console.log(`[migraciones] Ambiente "${env ?? "local"}": no se aplican migraciones en esta fase.`);
  process.exit(0);
}

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("[migraciones] Falta DATABASE_URL_UNPOOLED. Revisa que lanuit-staging esté conectada a Preview en Vercel.");
  process.exit(1);
}

try {
  await migrate(drizzle({ client: neon(url) }), { migrationsFolder: "./drizzle" });
  console.log("[migraciones] Base de datos de staging al día.");
} catch (error) {
  console.error("[migraciones] No se pudieron aplicar las migraciones:", error);
  process.exit(1);
}

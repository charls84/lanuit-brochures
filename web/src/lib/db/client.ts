import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/**
 * Conexión a la base de datos del ambiente actual. Vercel entrega DATABASE_URL
 * desde la integración de Neon: lanuit-staging en Preview y lanuit-prod en Production.
 */
function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Falta DATABASE_URL. Revisa que la base de datos de Neon esté conectada a este ambiente en Vercel.");
  }
  return url;
}

let instance: ReturnType<typeof drizzle<typeof schema>> | undefined;

export function db() {
  instance ??= drizzle({ client: neon(connectionString()), schema });
  return instance;
}

export { schema };

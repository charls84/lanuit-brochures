import "server-only";
import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "./client";

export const EXPECTED_TABLES = ["assets", "brands", "fichas", "settings", "brochures", "brochure_items", "brochure_versions", "library_photos"] as const;

export type DbHealth =
  | { ok: true; tables: { name: string; rows: number }[]; missing: string[] }
  | { ok: false; reason: "sin-conexion" | "error" };

/** Revisa la base de datos del ambiente actual: qué tablas existen y cuántas filas tiene cada una. */
export async function checkDatabase(): Promise<DbHealth> {
  await connection();
  if (!process.env.DATABASE_URL) return { ok: false, reason: "sin-conexion" };

  try {
    const result = await db().execute<{ table_name: string }>(
      sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`,
    );
    const present = new Set(result.rows.map((r) => r.table_name));
    const missing = EXPECTED_TABLES.filter((t) => !present.has(t));

    const tables: { name: string; rows: number }[] = [];
    for (const name of EXPECTED_TABLES) {
      if (!present.has(name)) continue;
      // Nombres fijos de la lista de arriba: no vienen del usuario.
      const count = await db().execute<{ n: string }>(sql`select count(*)::text as n from ${sql.identifier(name)}`);
      tables.push({ name, rows: Number(count.rows[0]?.n ?? 0) });
    }
    return { ok: true, tables, missing };
  } catch (error) {
    console.error("[estado] No se pudo consultar la base de datos:", error);
    return { ok: false, reason: "error" };
  }
}

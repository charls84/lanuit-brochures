import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { SettingsForm } from "@/features/ajustes/settings-form";
import type { BrochureData } from "@/features/brochure/types";
import { listBrochuresAdmin } from "@/features/brochures/data";
import { SEED_SETTINGS } from "@/features/fichas/seed-data";
import type { AssetView } from "@/features/fichas/data";
import { db, schema } from "@/lib/db/client";

export const metadata: Metadata = { title: "Ajustes · Brochures La Nuit" };
// Procesar un logo grande puede tardar unos segundos.
export const maxDuration = 60;

async function Settings() {
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Los ajustes se ven en staging.</p>;
  }
  const database = db();
  const [[row], brochures] = await Promise.all([database.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1), listBrochuresAdmin()]);
  const [logoRow] = row?.logoAssetId ? await database.select().from(schema.assets).where(eq(schema.assets.id, row.logoAssetId)).limit(1) : [];
  const logo: AssetView | null = logoRow
    ? { id: logoRow.id, url: logoRow.url, printUrl: logoRow.variants.print ?? logoRow.url, screenUrl: logoRow.variants.screen ?? logoRow.url, width: logoRow.width, height: logoRow.height }
    : null;

  const initial = {
    introTitle: row?.introTitle ?? SEED_SETTINGS.introTitle,
    introText: row?.introText ?? SEED_SETTINGS.introText,
    tagline: row?.tagline ?? SEED_SETTINGS.tagline,
    web: row?.web ?? SEED_SETTINGS.web,
    whatsapp: row?.whatsapp ?? SEED_SETTINGS.whatsapp,
    instagram: row?.instagram ?? SEED_SETTINGS.instagram,
    availabilityNote: row?.availabilityNote ?? SEED_SETTINGS.availabilityNote,
  };

  // Vista previa sobre el brochure más reciente; si no hay, uno vacío.
  const base: BrochureData = brochures[0]?.data ?? {
    id: "muestra",
    slug: "muestra",
    kind: "mensual",
    category: "apliques",
    clientName: null,
    period: "2026-12-01",
    stockCutoff: "2026-12-01",
    template: "galeria",
    accent: "dorado",
    titleFont: "Playfair Display",
    textFont: "Source Serif 4",
    showKicker: false,
    showDesigner: false,
    quote: null,
    settings: { ...initial, logo: null },
    models: [],
    cover: null,
    intro: null,
    index: null,
  };

  return <SettingsForm initial={initial} logo={logo} base={base} />;
}

export default function SettingsPage() {
  return (
    <>
      <TopBar />
      <main className="wrap wide">
        <div className="lead">
          <h1>Ajustes</h1>
          <p className="muted">Los datos fijos de La Nuit que aparecen en todos los brochures: introducción, lema, contactos y logo.</p>
        </div>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <Settings />
        </Suspense>
      </main>
    </>
  );
}

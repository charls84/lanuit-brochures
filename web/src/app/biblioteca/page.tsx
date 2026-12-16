import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { Unavailable } from "@/components/unavailable";
import { Library, type LibraryTab } from "@/features/biblioteca/library";
import { listLibraryPhotos } from "@/features/biblioteca/data";
import { getLaNuitSettings } from "@/features/brochure/data";

export const metadata: Metadata = { title: "Biblioteca · Brochures La Nuit" };
// Procesar una foto grande puede tardar unos segundos.
export const maxDuration = 60;

const TABS: LibraryTab[] = ["cover", "back", "intro", "index", "quote", "sin"];

async function LibraryView({ searchParams }: { searchParams: PageProps<"/biblioteca">["searchParams"] }) {
  await connection();
  const { pagina } = await searchParams;
  const tab = TABS.find((t) => t === pagina) ?? "todas";
  if (!process.env.DATABASE_URL) {
    return <Unavailable />;
  }
  const [photos, settings] = await Promise.all([listLibraryPhotos(), getLaNuitSettings()]);
  return <Library key={tab} photos={photos} settings={settings} initialTab={tab} />;
}

export default function LibraryPage({ searchParams }: PageProps<"/biblioteca">) {
  return (
    <>
      <TopBar />
      <main className="wrap wide">
        <div className="lead">
          <h1>Biblioteca</h1>
          <p className="muted">Fotos para portada, contraportada, introducción, índice y cita. Se suben una vez y sirven para cualquier brochure. Una misma foto puede ser para varias páginas.</p>
        </div>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <LibraryView searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

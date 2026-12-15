import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { Library } from "@/features/biblioteca/library";
import { listLibraryPhotos } from "@/features/biblioteca/data";
import { getLaNuitSettings } from "@/features/brochure/data";

export const metadata: Metadata = { title: "Biblioteca · Brochures La Nuit" };
// Procesar una foto grande puede tardar unos segundos.
export const maxDuration = 60;

async function LibraryView() {
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. La biblioteca se ve en staging.</p>;
  }
  const [photos, settings] = await Promise.all([listLibraryPhotos(), getLaNuitSettings()]);
  return <Library photos={photos} settings={settings} />;
}

export default function LibraryPage() {
  return (
    <>
      <TopBar />
      <main className="wrap wide">
        <div className="lead">
          <h1>Biblioteca</h1>
          <p className="muted">Fotos para portada, contraportada, introducción e índice. Se suben una vez y sirven para cualquier brochure; cada una dice para qué página alcanza.</p>
        </div>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <LibraryView />
        </Suspense>
      </main>
    </>
  );
}

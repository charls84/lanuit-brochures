import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { coverLine, periodLabel } from "@/features/brochure/pages";
import { BrochureBuilder } from "@/features/brochures/builder";
import { getBuilderData } from "@/features/brochures/data";

export const metadata: Metadata = { title: "Armar brochure · Brochures La Nuit" };

// Procesar una foto propia grande puede tardar unos segundos.
export const maxDuration = 60;

const STATUS: Record<string, string> = { borrador: "Borrador", en_revision: "En revisión", aprobado: "Aprobado", publicado: "Publicado" };

async function Builder({ params }: { params: PageProps<"/brochures/[id]">["params"] }) {
  const { id } = await params;
  const data = await getBuilderData(id);
  if (!data) notFound();
  const title = `${coverLine(data.meta)} · ${periodLabel(data.meta.period)}`;

  return (
    <>
      <div className="lead">
        <Link href="/brochures" className="back">
          ← Brochures
        </Link>
        <div className="row">
          <h1>{title}</h1>
          <span className={`chip ${data.meta.status === "publicado" ? "ok" : ""}`}>{STATUS[data.meta.status] ?? data.meta.status}</span>
          {data.meta.status !== "publicado" && data.versions.length > 0 && <span className="chip warn">Cambios sin publicar · el link muestra la versión {data.versions[0].version}</span>}
        </div>
      </div>
      <BrochureBuilder meta={data.meta} title={title} initial={data.initial} settings={data.settings} fichas={data.fichas} ownPhotos={data.ownPhotos} library={data.library} versions={data.versions} published={data.published} />
    </>
  );
}

export default function BrochureBuilderPage({ params }: PageProps<"/brochures/[id]">) {
  return (
    <>
      <TopBar />
      <main className="wrap wide">
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <Builder params={params} />
        </Suspense>
      </main>
    </>
  );
}

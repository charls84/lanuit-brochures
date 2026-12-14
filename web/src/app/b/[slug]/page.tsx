import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "./viewer.css";
import { BrochurePages, pageCount } from "@/features/brochure/brochure-pages";
import { getBrochure, getPreviewUrl } from "@/features/brochure/data";
import { coverLine, periodLabel } from "@/features/brochure/pages";

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const brochure = await getBrochure(slug);
  if (!brochure) return { title: "Brochure no encontrado · La Nuit" };
  const title = `${coverLine(brochure)} · ${periodLabel(brochure.period)} · La Nuit`;
  const description = "Brochure de La Nuit Iluminación. Ábrelo para ver los modelos disponibles o descarga el PDF.";
  const preview = await getPreviewUrl(slug);
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: preview ? [{ url: preview, width: 600, alt: title }] : [] },
  };
}

async function Viewer({ params }: { params: PageProps<"/b/[slug]">["params"] }) {
  const { slug } = await params;
  const brochure = await getBrochure(slug);
  if (!brochure) notFound();
  const pdfHref = `/api/brochures/${brochure.slug}/pdf`;

  return (
    <div className="viewer">
      <header className="viewer-bar">
        <span className="viewer-mark">LA NUIT</span>
        <span className="viewer-title">
          {coverLine(brochure)} · {periodLabel(brochure.period)}
        </span>
        <a className="viewer-download" href={pdfHref}>
          Descargar PDF
        </a>
      </header>
      <main className="viewer-scroll" aria-label={`Brochure de ${pageCount(brochure)} páginas`}>
        <BrochurePages b={brochure} mode="screen" className="viewer-pages" />
      </main>
    </div>
  );
}

export default function BrochureLinkPage({ params }: PageProps<"/b/[slug]">) {
  return (
    <Suspense fallback={<p className="viewer-loading">Abriendo el brochure…</p>}>
      <Viewer params={params} />
    </Suspense>
  );
}

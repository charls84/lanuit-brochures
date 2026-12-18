import type { Metadata } from "next";
import { Suspense } from "react";
import "./viewer.css";
import { LaNuitLogo } from "@/components/la-nuit-logo";
import { BrochurePages, pageCount } from "@/features/brochure/brochure-pages";
import { getPublished } from "@/features/brochure/data";
import { brochureName } from "@/features/brochure/texts";
import { ViewerShell } from "./viewer-shell";

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const published = await getPublished(slug);
  // El link del cliente no ofrece instalar la plataforma: solo la plataforma es una aplicación instalable.
  const notInstallable = { manifest: null, appleWebApp: null };
  if (!published) return { title: "Brochure no disponible · La Nuit", ...notInstallable };
  const brochure = published.data;
  const title = `${brochureName(brochure)} · La Nuit`;
  const description = "Brochure de La Nuit Iluminación. Ábrelo para ver los modelos disponibles o descarga el PDF.";
  const preview = published.previewUrl;
  return {
    ...notInstallable,
    title,
    description,
    openGraph: { title, description, type: "website", images: preview ? [{ url: preview, width: 600, alt: title }] : [] },
  };
}

async function Viewer({ params }: { params: PageProps<"/b/[slug]">["params"] }) {
  const { slug } = await params;
  // El cliente ve solo la última versión publicada; un borrador no se muestra.
  const published = await getPublished(slug);
  if (!published) return <NotPublished />;
  const brochure = published.data;
  const pdfHref = `/api/brochures/${brochure.slug}/pdf`;

  return (
    <ViewerShell title={brochureName(brochure)} pdfHref={pdfHref} pages={pageCount(brochure)} brochure={brochure}>
      <BrochurePages b={brochure} mode="screen" className="viewer-pages" />
    </ViewerShell>
  );
}

function NotPublished() {
  return (
    <main className="viewer viewer-empty">
      <div>
        <LaNuitLogo variant="oscuro" className="viewer-mark" />
        <h1>Este brochure no está disponible</h1>
        <p>Puede que todavía no se haya publicado o que el link esté incompleto. Pide el link actualizado a tu asesor de La Nuit.</p>
      </div>
    </main>
  );
}

export default function BrochureLinkPage({ params }: PageProps<"/b/[slug]">) {
  return (
    <Suspense fallback={<p className="viewer-loading">Abriendo el brochure…</p>}>
      <Viewer params={params} />
    </Suspense>
  );
}

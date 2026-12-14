import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrochurePages, pageCount } from "@/features/brochure/brochure-pages";
import { getBrochure } from "@/features/brochure/data";

export const metadata: Metadata = { title: "Vista de impresión · Brochures La Nuit" };

async function PrintView({ params }: { params: PageProps<"/print/[slug]">["params"] }) {
  const { slug } = await params;
  const brochure = await getBrochure(slug);
  if (!brochure) notFound();

  const missing = brochure.models.filter((m) => !m.ambient).map((m) => m.name);
  return (
    <>
      <div className="print-bar no-print">
        <div>
          <Link href="/" className="back">
            ← Inicio
          </Link>
          <h1 style={{ fontSize: 20 }}>Vista de impresión</h1>
          <p className="muted small">
            {pageCount(brochure)} páginas A4 · plantilla Galería · tipografía Clásica La Nuit
          </p>
        </div>
        <div className="row">
          <Link className="btn ghost" href={`/b/${brochure.slug}`}>
            Ver link para clientes
          </Link>
          <a className="btn" href={`/api/brochures/${brochure.slug}/pdf`}>
            Descargar PDF
          </a>
        </div>
        {missing.length > 0 && (
          <div className="notice-box small" role="status">
            Faltan fotos de ambiente de {missing.join(", ")}. Sus páginas muestran un recuadro de marcador.
          </div>
        )}
      </div>
      <BrochurePages b={brochure} mode="print" className="print-sheet" />
    </>
  );
}

export default function PrintPage({ params }: PageProps<"/print/[slug]">) {
  return (
    <Suspense fallback={<p className="wrap muted">Cargando el brochure…</p>}>
      <PrintView params={params} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { getFicha, listBrands, listFichaTexts } from "@/features/fichas/data";
import { FichaEditor } from "@/features/fichas/ficha-editor";
import { PhotoInfo } from "@/features/fichas/photo-info";
import { PhotoSlot } from "@/features/fichas/photo-slot";
import { PHOTO_KINDS } from "@/lib/images/sizes";

export const metadata: Metadata = { title: "Editar ficha · Brochures La Nuit" };

// Procesar una foto grande (medidas y dos versiones) puede tardar unos segundos.
export const maxDuration = 60;

async function FichaDetail({ params }: { params: PageProps<"/fichas/[id]">["params"] }) {
  const { id } = await params;
  const [ficha, brands, others] = await Promise.all([getFicha(id), listBrands(), listFichaTexts()]);
  if (!ficha) notFound();

  return (
    <>
      <div className="lead">
        <Link href="/fichas" className="back">
          ← Fichas
        </Link>
        <h1>
          {ficha.name}
          {ficha.variant && <span className="muted"> {ficha.variant}</span>}
        </h1>
      </div>
      <FichaEditor
        ficha={ficha}
        brands={brands}
        others={others}
        photos={
          <div className="slots">
            {PHOTO_KINDS.map((kind) => (
              <PhotoSlot key={kind} fichaId={ficha.id} kind={kind} asset={ficha.photos[kind]}>
                <PhotoInfo kind={kind} asset={ficha.photos[kind]} zoom={ficha.framing.zoom} />
              </PhotoSlot>
            ))}
            <p className="small muted">
              Formatos: JPG, PNG o WebP, hasta 30 MB. La imagen original se guarda tal cual; la aplicación crea una versión para el PDF y otra más
              liviana para el link.
            </p>
          </div>
        }
      />
    </>
  );
}

function DetailSkeleton() {
  return (
    <div className="lead" aria-busy="true">
      <div className="skeleton" style={{ height: 32, width: 220 }} />
      <div className="card skeleton" />
    </div>
  );
}

export default function FichaPage({ params }: PageProps<"/fichas/[id]">) {
  return (
    <>
      <TopBar />
      <main className="wrap wide">
        <Suspense fallback={<DetailSkeleton />}>
          <FichaDetail params={params} />
        </Suspense>
      </main>
    </>
  );
}

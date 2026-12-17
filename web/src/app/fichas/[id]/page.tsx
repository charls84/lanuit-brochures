import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { getFicha, listBrands, listFichaTexts } from "@/features/fichas/data";
import { FichaEditor } from "@/features/fichas/ficha-editor";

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
        <h1 className="sr-only">Ficha de {ficha.name}</h1>
      </div>
      <FichaEditor
        ficha={ficha}
        brands={brands}
        others={others}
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { getFicha } from "@/features/fichas/data";
import { PhotoInfo } from "@/features/fichas/photo-info";
import { PhotoSlot } from "@/features/fichas/photo-slot";
import { countWords, MAX_BODY_WORDS } from "@/lib/db/validation";
import { PHOTO_KINDS } from "@/lib/images/sizes";

// Procesar una foto grande (medidas y dos versiones) puede tardar unos segundos.
export const maxDuration = 60;

async function FichaDetail({ params }: { params: PageProps<"/fichas/[id]">["params"] }) {
  const { id } = await params;
  const ficha = await getFicha(id);
  if (!ficha) notFound();

  const words = countWords(ficha.body);
  return (
    <>
      <div className="lead">
        <Link href="/fichas" className="back">
          ← Fichas
        </Link>
        <h1>{ficha.name}</h1>
        <p className="muted">
          {ficha.brand}
          {ficha.designer ? ` · Diseño de ${ficha.designer}` : ""}
        </p>
      </div>

      <section className="card">
        <h2>Texto de la página</h2>
        <p className="body-text">{ficha.body || <span className="muted">Sin texto todavía.</span>}</p>
        <p className={`small ${words > MAX_BODY_WORDS ? "error-text" : "muted"}`}>
          {words} de {MAX_BODY_WORDS} palabras. La edición del texto llega con el editor de fichas.
        </p>
      </section>

      <div className="slots">
        {PHOTO_KINDS.map((kind) => (
          <PhotoSlot key={kind} fichaId={ficha.id} kind={kind} asset={ficha.photos[kind]}>
            <PhotoInfo kind={kind} asset={ficha.photos[kind]} zoom={ficha.zoom} />
          </PhotoSlot>
        ))}
      </div>

      <p className="small muted">
        Formatos: JPG, PNG o WebP, hasta 30 MB. La imagen original se guarda tal cual; la aplicación crea una versión para el PDF y otra más liviana para el link.
      </p>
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
      <main className="wrap">
        <Suspense fallback={<DetailSkeleton />}>
          <FichaDetail params={params} />
        </Suspense>
      </main>
    </>
  );
}

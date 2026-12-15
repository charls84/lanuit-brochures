import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { buildPages, coverLine, periodLabel } from "@/features/brochure/pages";
import { listBrochuresAdmin } from "@/features/brochures/data";
import { DuplicateButton } from "@/features/brochures/duplicate-button";
import { monthOptions } from "@/features/brochures/months";
import { NewBrochureForm } from "@/features/brochures/new-brochure-form";

export const metadata: Metadata = { title: "Brochures · Brochures La Nuit" };

const STATUS: Record<string, { label: string; tone: string }> = {
  borrador: { label: "Borrador", tone: "" },
  en_revision: { label: "En revisión", tone: "warn" },
  aprobado: { label: "Aprobado", tone: "ok" },
  publicado: { label: "Publicado", tone: "ok" },
};

const editedFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

async function BrochureList({ searchParams }: { searchParams: PageProps<"/brochures">["searchParams"] }) {
  await connection();
  const startOpen = (await searchParams).crear === "1";
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Los brochures se ven en staging.</p>;
  }
  const items = await listBrochuresAdmin();
  return (
    <>
      <NewBrochureForm key={startOpen ? "abierto" : "cerrado"} months={monthOptions(3)} startOpen={startOpen} />
      {items.length === 0 ? (
        <p className="card muted">Todavía no hay brochures. Crea el primero.</p>
      ) : (
        <ul className="b-list">
          {items.map(({ meta, data, publishedVersion, updatedAt }) => {
            const pages = buildPages(data);
            const status = meta.retired ? { label: "Retirado", tone: "" } : (STATUS[meta.status] ?? STATUS.borrador);
            return (
              <li key={meta.id} className="card b-item">
                <Link href={`/brochures/${meta.id}`} className="b-cover" aria-hidden tabIndex={-1}>
                  <BrochureFrame b={data}>
                    <PageView page={pages[0]} b={data} mode="screen" />
                  </BrochureFrame>
                </Link>
                <div className="list-main">
                  <Link href={`/brochures/${meta.id}`} className="list-title">
                    {coverLine(data)} · {periodLabel(data.period)}
                  </Link>
                  <span className="small muted">
                    {data.models.length} {data.models.length === 1 ? "modelo" : "modelos"} · {pages.length} páginas · editado el {editedFormat.format(updatedAt)}
                  </span>
                  <span className="chips">
                    <span className={`chip ${status.tone}`}>{status.label}</span>
                    {meta.status !== "publicado" && publishedVersion && <span className="chip warn">Cambios sin publicar</span>}
                  </span>
                </div>
                <div className="row">
                  <Link href={`/brochures/${meta.id}`} className="btn">
                    Abrir
                  </Link>
                  <DuplicateButton meta={meta} months={monthOptions(6)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function BrochuresPage({ searchParams }: PageProps<"/brochures">) {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <div className="lead">
          <h1>Brochures</h1>
          <p className="muted">Arma el brochure del mes o uno para un cliente con las fichas completas. El mes siguiente, duplícalo y cambia solo lo necesario.</p>
        </div>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <BrochureList searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

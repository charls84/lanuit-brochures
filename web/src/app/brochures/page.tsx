import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { buildPages, coverLine, monthName, nextPeriod, periodLabel } from "@/features/brochure/pages";
import { listBrochuresAdmin } from "@/features/brochures/data";
import { DuplicateButton } from "@/features/brochures/duplicate-button";
import { NewBrochureForm } from "@/features/brochures/new-brochure-form";

export const metadata: Metadata = { title: "Brochures · Brochures La Nuit" };

const STATUS: Record<string, { label: string; tone: string }> = {
  borrador: { label: "Borrador", tone: "" },
  en_revision: { label: "En revisión", tone: "warn" },
  aprobado: { label: "Aprobado", tone: "ok" },
  publicado: { label: "Publicado", tone: "ok" },
};

/** Este mes y los dos siguientes, en la zona horaria de Colombia. */
function monthOptions(): { value: string; label: string }[] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit" }).format(new Date());
  let period = `${today}-01`;
  const months = [];
  for (let i = 0; i < 3; i++) {
    months.push({ value: period, label: periodLabel(period).replace(",", "") });
    period = nextPeriod(period);
  }
  return months;
}

async function BrochureList() {
  await connection();
  if (!process.env.DATABASE_URL) {
    return <p className="card muted">Este ambiente no tiene base de datos conectada. Los brochures se ven en staging.</p>;
  }
  const items = await listBrochuresAdmin();
  return (
    <>
      <NewBrochureForm months={monthOptions()} />
      {items.length === 0 ? (
        <p className="card muted">Todavía no hay brochures. Crea el primero.</p>
      ) : (
        <ul className="b-list">
          {items.map(({ meta, data, publishedVersion }) => {
            const pages = buildPages(data);
            const status = STATUS[meta.status] ?? STATUS.borrador;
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
                    {data.models.length} {data.models.length === 1 ? "modelo" : "modelos"} · {pages.length} páginas
                  </span>
                  <span>
                    <span className={`chip ${status.tone}`}>{status.label}</span>
                    {meta.status !== "publicado" && publishedVersion && <span className="chip warn"> Cambios sin publicar</span>}
                  </span>
                </div>
                <div className="row">
                  <Link href={`/brochures/${meta.id}`} className="btn">
                    Abrir
                  </Link>
                  {meta.kind === "mensual" && <DuplicateButton id={meta.id} nextMonth={monthName(nextPeriod(meta.period))} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function BrochuresPage() {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <div className="lead">
          <h1>Brochures</h1>
          <p className="muted">Arma el brochure del mes o uno para un cliente con las fichas completas. El mes siguiente, duplícalo y cambia solo lo necesario.</p>
        </div>
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <BrochureList />
        </Suspense>
      </main>
    </>
  );
}

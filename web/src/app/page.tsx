import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { brochureFontClasses } from "@/features/brochure/fonts";
import { periodLabel } from "@/features/brochure/pages";
import { textsOf } from "@/features/brochure/texts";
import { listBrochuresAdmin } from "@/features/brochures/data";
import { listFichas } from "@/features/fichas/data";
import { fichaStatus } from "@/features/fichas/status";
import { Kiosk } from "@/features/kiosco/kiosk";
import type { KioskItem } from "@/features/kiosco/types";
import { checkDatabase } from "@/lib/db/health";

const editedFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "America/Bogota" });

async function Home() {
  await connection();
  const health = await checkDatabase();
  if (!health.ok || health.missing.length > 0) {
    return (
      <div className="wrap">
        <div className="card">
          <div className="row">
            <h2>Base de datos</h2>
            <span className="chip warn">{!health.ok ? (health.reason === "sin-conexion" ? "Sin conexión" : "No responde") : "Faltan tablas"}</span>
          </div>
          <p className="muted">
            {!health.ok
              ? health.reason === "sin-conexion"
                ? "Este ambiente no tiene una base de datos conectada. En el computador es normal: las claves solo están en Vercel."
                : "No pudimos consultar la base de datos. Revisa en Vercel que la base esté conectada a este ambiente y vuelve a cargar la página."
              : `Faltan ${health.missing.join(", ")}. Se crean en el próximo despliegue de este ambiente.`}
          </p>
        </div>
      </div>
    );
  }

  const [brochures, fichas] = await Promise.all([listBrochuresAdmin(), listFichas()]);
  const status = fichas.map(fichaStatus);
  const items: KioskItem[] = brochures.map(({ meta, data, publishedVersion, updatedAt }) => ({
    id: meta.id,
    slug: meta.slug,
    title: textsOf(data).coverTitle,
    periodLabel: periodLabel(data.period),
    edited: `editado el ${editedFormat.format(updatedAt)}`,
    models: data.models.length,
    status: meta.retired ? "retirado" : publishedVersion === null ? "borrador" : meta.status === "publicado" ? "publicado" : "cambios",
    data,
  }));
  // Destacado: el último que se tocó (no el del mes más reciente), y que ya tenga modelos.
  const byEdit = [...brochures].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  const latest = byEdit.find((b) => b.data.models.length > 0) ?? byEdit[0];

  return (
    <Kiosk
      items={items}
      featuredId={latest?.meta.id ?? null}
      fichas={{ total: fichas.length, incomplete: status.filter((s) => s.missing.length > 0).length, small: status.filter((s) => s.smallPhoto).length }}
    />
  );
}

export default function HomePage() {
  return (
    <>
      <TopBar />
      <main className={`kiosk-page ${brochureFontClasses}`}>
        <div className="kiosk-wrap">
          <Suspense
            fallback={
              <div className="kz-hero" aria-busy="true">
                <div className="kz-skeleton" />
              </div>
            }
          >
            <Home />
          </Suspense>
        </div>
      </main>
    </>
  );
}

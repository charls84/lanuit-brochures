import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { Unavailable } from "@/components/unavailable";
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
    console.error("[inicio] Base de datos no disponible:", health.ok ? `faltan ${health.missing.join(", ")}` : health.reason);
    return (
      <div className="wrap">
        <Unavailable />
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
    label: meta.label,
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

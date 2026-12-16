import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { BrochureBuilder } from "@/features/brochures/builder";
import { getBuilderData } from "@/features/brochures/data";
import { monthOptions } from "@/features/brochures/months";

export const metadata: Metadata = { title: "Armar brochure · Brochures La Nuit" };

// Procesar una foto propia grande puede tardar unos segundos.
export const maxDuration = 60;

async function Builder({ params }: { params: PageProps<"/brochures/[id]">["params"] }) {
  const { id } = await params;
  const data = await getBuilderData(id);
  if (!data) notFound();
  return <BrochureBuilder key={data.meta.id} {...data} months={monthOptions(12, [data.meta.period])} />;
}

export default function BrochureBuilderPage({ params }: PageProps<"/brochures/[id]">) {
  return (
    <>
      <TopBar />
      <main className="wrap wide builder-wrap">
        <Suspense fallback={<div className="card skeleton" aria-busy="true" />}>
          <Builder params={params} />
        </Suspense>
      </main>
    </>
  );
}

import { getDownloadUrl } from "@vercel/blob";
import { and, eq, inArray, max } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/lib/db/client";
import { coverLine, periodLabel } from "@/features/brochure/pages";
import { getPublishedVersion } from "@/features/brochure/data";
import { renderBrochure } from "@/features/pdf/render";
import { adminOrError } from "@/lib/auth/session";
import { putPublic, storageConfigured } from "@/lib/storage/blob";

// Abrir Chromium y armar el PDF puede tardar entre 10 y 30 segundos la primera vez.
export const maxDuration = 60;

const { brochures, brochureItems, brochureVersions, fichas, settings, assets } = schema;

function fileName(b: { kind: "mensual" | "demanda"; category: string; clientName: string | null; period: string }): string {
  const base = `La Nuit ${coverLine(b)} ${periodLabel(b.period)}`;
  return `${base.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "")}.pdf`;
}

async function store(slug: string, name: string, rendered: { pdf: Buffer; preview: Buffer }) {
  const database = db();
  const folder = `brochures/${slug}/${Date.now()}`;
  const [pdfUrl, previewUrl] = await Promise.all([
    putPublic(`${folder}/${name}`, rendered.pdf, "application/pdf"),
    rendered.preview.length ? putPublic(`${folder}/vista-previa.jpg`, rendered.preview, "image/jpeg") : Promise.resolve(null),
  ]);
  const [pdf] = await database.insert(assets).values({ kind: "pdf", url: pdfUrl, bytes: rendered.pdf.byteLength, mime: "application/pdf" }).returning({ id: assets.id });
  const preview = previewUrl
    ? (await database.insert(assets).values({ kind: "preview", url: previewUrl, width: 600, bytes: rendered.preview.byteLength, mime: "image/jpeg" }).returning({ id: assets.id }))[0]
    : null;
  return { pdfUrl, pdfId: pdf.id, previewId: preview?.id ?? null };
}

/**
 * PDF del brochure.
 * - Por defecto (clientes): el PDF de la última versión publicada. Se genera una vez y se guarda con la versión.
 * - `?borrador=1` (con sesión): el PDF de lo que hay en el borrador; se reutiliza mientras nada cambie.
 * - `?regenerar=1` (con sesión): fuerza un PDF nuevo.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/brochures/[slug]/pdf">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return NextResponse.json({ error: "Dirección no válida." }, { status: 400 });
  if (!storageConfigured()) return NextResponse.json({ error: "Este ambiente no tiene almacenamiento de archivos." }, { status: 503 });

  const database = db();
  const [b] = await database.select().from(brochures).where(eq(brochures.slug, slug)).limit(1);
  if (!b) return NextResponse.json({ error: "No encontramos ese brochure." }, { status: 404 });

  const draft = request.nextUrl.searchParams.get("borrador") === "1";
  const force = request.nextUrl.searchParams.get("regenerar") === "1";
  // Ver el borrador o forzar un PDF nuevo es solo para quien tiene sesión; el cliente solo descarga lo publicado.
  if ((draft || force) && (await adminOrError())) return NextResponse.json({ error: "Entra a la plataforma para ver este PDF." }, { status: 401 });
  const origin = request.nextUrl.origin;
  const protectionCookie = request.cookies.get("_vercel_jwt")?.value;

  try {
    if (!draft) {
      const published = await getPublishedVersion(slug);
      if (!published) return NextResponse.json({ error: "Este brochure todavía no está publicado." }, { status: 404 });
      if (published.pdfUrl && !force) return NextResponse.redirect(getDownloadUrl(published.pdfUrl), 302);

      const rendered = await renderBrochure({ origin, slug, versionId: published.id, protectionCookie });
      const name = fileName(published.data).replace(/\.pdf$/, published.version > 1 ? `-v${published.version}.pdf` : ".pdf");
      const saved = await store(slug, name, rendered);
      await database.update(brochureVersions).set({ pdfAssetId: saved.pdfId, previewAssetId: saved.previewId }).where(eq(brochureVersions.id, published.id));
      return NextResponse.redirect(getDownloadUrl(saved.pdfUrl), 302);
    }

    if (b.pdfAssetId && !force) {
      const [pdf] = await database.select().from(assets).where(eq(assets.id, b.pdfAssetId)).limit(1);
      const items = await database.select({ id: brochureItems.fichaId }).from(brochureItems).where(eq(brochureItems.brochureId, b.id));
      const [fichaChange] = items.length ? await database.select({ at: max(fichas.updatedAt) }).from(fichas).where(inArray(fichas.id, items.map((i) => i.id))) : [{ at: null }];
      const [settingsRow] = await database.select({ at: settings.updatedAt }).from(settings).where(and(eq(settings.id, 1)));
      const lastChange = Math.max(b.updatedAt.getTime(), fichaChange?.at?.getTime() ?? 0, settingsRow?.at.getTime() ?? 0);
      if (pdf && pdf.createdAt.getTime() > lastChange) return NextResponse.redirect(getDownloadUrl(pdf.url), 302);
    }
    const rendered = await renderBrochure({ origin, slug, protectionCookie });
    const saved = await store(slug, fileName(b).replace(/\.pdf$/, "-borrador.pdf"), rendered);
    // No se toca updated_at: generar el PDF no es un cambio del brochure.
    await database.update(brochures).set({ pdfAssetId: saved.pdfId }).where(eq(brochures.id, b.id));
    return NextResponse.redirect(getDownloadUrl(saved.pdfUrl), 302);
  } catch (error) {
    console.error("[pdf]", error);
    return NextResponse.json({ error: "No pudimos generar el PDF. Vuelve a intentarlo en unos segundos." }, { status: 500 });
  }
}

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

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Página sencilla con la marca de La Nuit: quien pulsa "Descargar PDF" nunca ve un mensaje técnico. */
function messagePage(status: number, title: string, text: string, back?: { href: string; label: string }) {
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · La Nuit</title>
<style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#2a2723;color:#fff;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px;text-align:center}main{max-width:420px}.m{color:#d3b767;letter-spacing:.2em;font-size:14px}h1{font-size:22px;margin:12px 0}p{color:rgba(255,255,255,.75);margin:0 0 20px}a{display:inline-block;background:#d3b767;color:#171717;font-weight:600;text-decoration:none;padding:10px 16px;border-radius:7px}</style></head>
<body><main><span class="m">LA NUIT</span><h1>${esc(title)}</h1><p>${esc(text)}</p>${back ? `<a href="${esc(back.href)}">${esc(back.label)}</a>` : ""}</main></body></html>`;
  return new NextResponse(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

const NOT_AVAILABLE = () => messagePage(404, "Este brochure no está disponible", "Puede que todavía no se haya publicado o que el link esté incompleto. Pide el link actualizado a tu asesor de La Nuit.");

/**
 * PDF del brochure.
 * - Por defecto (clientes): el PDF de la última versión publicada. Se prepara al publicar; el público nunca
 *   lanza la generación (es costosa), solo descarga lo que ya existe.
 * - `?borrador=1` (con sesión): el PDF de lo que hay en el borrador; se reutiliza mientras nada cambie.
 * - `?regenerar=1` (con sesión): fuerza un PDF nuevo.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/brochures/[slug]/pdf">) {
  const { slug } = await params;
  const admin = !(await adminOrError());
  // Un brochure que no existe y uno sin publicar responden igual: no se revela qué nombres existen.
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return NOT_AVAILABLE();
  if (!storageConfigured()) return messagePage(503, "El PDF no está disponible", "Este ambiente no tiene almacenamiento de archivos conectado.");

  const draft = request.nextUrl.searchParams.get("borrador") === "1";
  const force = request.nextUrl.searchParams.get("regenerar") === "1";
  // Ver el borrador o forzar un PDF nuevo es solo para quien tiene sesión.
  if ((draft || force) && !admin) return messagePage(401, "Entra a la plataforma", "Este PDF solo se puede ver con sesión iniciada.", { href: "/entrar", label: "Entrar" });

  const database = db();
  const [b] = await database.select().from(brochures).where(eq(brochures.slug, slug)).limit(1);
  if (!b) return NOT_AVAILABLE();
  const origin = request.nextUrl.origin;
  const protectionCookie = request.cookies.get("_vercel_jwt")?.value;
  const link = { href: `/b/${slug}`, label: "Volver al brochure" };

  try {
    if (!draft) {
      const published = await getPublishedVersion(slug);
      if (!published) return NOT_AVAILABLE();
      if (published.pdfUrl && !force) return NextResponse.redirect(getDownloadUrl(published.pdfUrl), 302);
      if (!admin) return messagePage(503, "El PDF se está preparando", "Vuelve a intentarlo en unos minutos. Mientras tanto puedes ver el brochure completo en el link.", link);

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
    return messagePage(500, "No pudimos generar el PDF", "Vuelve a intentarlo en unos segundos.", draft ? undefined : link);
  }
}

import "server-only";
import puppeteer, { type Browser } from "puppeteer-core";
import sharp from "sharp";
import { createPrintToken } from "@/lib/auth/print-token";

/** Chrome instalado en Windows, para probar en el computador. En Vercel se usa @sparticuz/chromium. */
const LOCAL_CHROME = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

/** 210 mm a 96 ppp: la página del brochure se ve a tamaño real en la captura de la portada. */
const VIEWPORT = { width: 900, height: 1200, deviceScaleFactor: 1 };

async function launch(): Promise<Browser> {
  if (process.env.VERCEL) {
    const chromium = (await import("@sparticuz/chromium")).default;
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
      executablePath: await chromium.executablePath(),
      headless: "shell",
      defaultViewport: VIEWPORT,
    });
  }
  return puppeteer.launch({ executablePath: LOCAL_CHROME, headless: true, defaultViewport: VIEWPORT });
}

export type RenderedBrochure = { pdf: Buffer; preview: Buffer; pages: number };

/**
 * Abre la vista de impresión del brochure en Chromium y la imprime a PDF A4.
 * También captura la portada como imagen de vista previa (para WhatsApp y otras redes).
 *
 * `protectionCookie`: en staging, Vercel pide iniciar sesión para ver la aplicación. Se reenvía la
 * cookie de sesión de quien pidió el PDF, solo para el dominio de la aplicación (nunca a otros sitios).
 */
export async function renderBrochure({ origin, slug, versionId, protectionCookie }: { origin: string; slug: string; versionId?: string; protectionCookie?: string }): Promise<RenderedBrochure> {
  const browser = await launch();
  try {
    if (protectionCookie) {
      const { hostname } = new URL(origin);
      await browser.setCookie({ name: "_vercel_jwt", value: protectionCookie, domain: hostname, path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
    }
    const page = await browser.newPage();
    // Permiso interno de pocos minutos: la vista de impresión pide sesión, y el generador no tiene una.
    const token = createPrintToken(slug);
    const query = new URLSearchParams();
    if (token) query.set("t", token);
    if (versionId) query.set("version", versionId);
    const printUrl = `${origin}/print/${encodeURIComponent(slug)}${query.size ? `?${query}` : ""}`;
    await page.goto(printUrl, { waitUntil: "networkidle0", timeout: 45_000 });

    // Que no salga el PDF con tipografías de respaldo ni con fotos a medio cargar.
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images).map((img) =>
          img.complete ? Promise.resolve() : new Promise<void>((done) => { img.onload = img.onerror = () => done(); }),
        ),
      );
    });

    const pages = await page.$$eval(".print-sheet .pg", (els) => els.length);
    if (pages === 0) throw new Error("La vista de impresión no mostró páginas (¿pidió iniciar sesión?).");

    const pdf = Buffer.from(await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }));

    const cover = await page.$(".print-sheet .pg.cover");
    const shot = cover ? Buffer.from(await cover.screenshot({ type: "png" })) : Buffer.alloc(0);
    // Vista previa liviana: WhatsApp no muestra imágenes de más de ~300 KB.
    const preview = shot.length ? await sharp(shot).resize({ width: 600 }).jpeg({ quality: 72, mozjpeg: true }).toBuffer() : shot;

    return { pdf, preview, pages };
  } finally {
    await browser.close();
  }
}

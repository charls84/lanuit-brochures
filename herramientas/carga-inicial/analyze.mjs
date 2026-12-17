// Analiza un brochure: texto por página (por tamaño de letra) y clasificación de imágenes.
// Uso: node analyze.mjs <pdfjs-dir> <sharp-dir> <pdf> <carpeta-imagenes> <categoria>
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [pdfjsDir, sharpDir, pdfPath, imgDir, category] = process.argv.slice(2);
const pdfjs = await import(pathToFileURL(path.join(pdfjsDir, "node_modules/pdfjs-dist/legacy/build/pdf.mjs")).href);
const sharp = createRequire(path.join(sharpDir, "package.json"))("sharp");
const doc = await pdfjs.getDocument({ data: new Uint8Array(await readFile(pdfPath)), isEvalSupported: false }).promise;
const images = JSON.parse(await readFile(path.join(imgDir, "reporte.json"), "utf8"));

async function stats(file) {
  // A resolución completa: proporción de píxeles visibles y cuántos están rodeados de otros visibles (relleno).
  const { data, info } = await sharp(path.join(imgDir, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, on = (x, y) => data[(y * W + x) * 4 + 3] > 40;
  let opaque = 0, interior = 0, sat = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!on(x, y)) continue;
    opaque++;
    const i = (y * W + x) * 4, mx = Math.max(data[i], data[i + 1], data[i + 2]), mn = Math.min(data[i], data[i + 1], data[i + 2]);
    sat += mx ? (mx - mn) / mx : 0;
    if (on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1) && on(x - 2 < 0 ? 0 : x - 2, y) && on(x + 2 >= W ? W - 1 : x + 2, y)) interior++;
  }
  return { opaque: opaque / (W * H), fill: opaque ? interior / opaque : 0, sat: opaque ? sat / opaque : 0 };
}
async function hash(file) {
  // Se recorta el margen vacío antes de comparar: dos logos con mucho blanco alrededor no deben parecer iguales.
  const trimmed = await sharp(path.join(imgDir, file)).flatten({ background: "#ffffff" }).trim().toBuffer().catch(() => null);
  const { data } = await sharp(trimmed ?? path.join(imgDir, file)).flatten({ background: "#ffffff" }).grayscale().resize(24, 8, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const avg = data.reduce((a, b) => a + b, 0) / data.length;
  return Array.from(data, (v) => (v < avg ? "1" : "0")).join("");
}

const pages = [];
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const content = await page.getTextContent();
  const items = content.items.filter((it) => it.str.trim()).map((it) => ({ s: it.str, size: Math.round(Math.hypot(it.transform[2], it.transform[3]) * 10) / 10, eol: it.hasEOL }));
  const sizes = [...new Set(items.map((i) => i.size))].sort((a, b) => b - a);
  const join = (arr) => arr.map((i) => i.s).join(" ").replace(/\s+/g, " ").replace(/ ([,.;:])/g, "$1").trim();
  const titleSize = sizes[0];
  const title = join(items.filter((i) => i.size === titleSize));
  // Cuerpo: el tamaño con más caracteres, sin contar el título ni números sueltos.
  const bySize = new Map();
  for (const i of items) if (i.size !== titleSize && !/^\d+$/.test(i.s.trim())) bySize.set(i.size, (bySize.get(i.size) ?? 0) + i.s.length);
  const bodySize = [...bySize.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  // Textos cortos de tamaño intermedio: la variante ("Modular") o el crédito ("Diseño de …").
  const mid = items.filter((i) => i.size < titleSize && i.size !== bodySize && i.s.trim().length > 1 && !/^\d+$/.test(i.s.trim()) && !/cm$/.test(i.s.trim()) && !/LANUIT|lanuit|\+57/.test(i.s));
  const subtitle = join(mid).slice(0, 80);
  const body = bodySize ? join(items.filter((i) => i.size === bodySize && !/\d+([,.]\d+)?\s*cm$/.test(i.s.trim()))) : "";
  const imgs = images.filter((i) => i.page === p && i.px !== "249x84");
  const classified = [];
  for (const img of imgs) {
    const [w, h] = img.px.split("x").map(Number);
    const st = await stats(img.file);
    const area = img.box.w * img.box.h;
    let kind;
    const logoLike = img.alpha && img.box.h <= 7 && w / h > 2.2;
    if (logoLike) kind = "logo";
    else if (!img.alpha || st.opaque > 0.97) kind = area > 900 ? "ambiente" : "producto?";
    else kind = st.fill < 0.55 ? "dibujo" : "producto";
    classified.push({ ...img, w, h, area, kind, st, hash: img.alpha ? await hash(img.file) : undefined });
  }
  pages.push({ page: p, title, subtitle, titleSize, body, bodySize, images: classified });
}
await writeFile(path.join(imgDir, "analisis.json"), JSON.stringify({ category, pages }, null, 1));
for (const pg of pages) console.log(pg.page, "|", pg.title.slice(0, 40), "|", pg.subtitle, "|", pg.body.slice(0, 70), "|", pg.images.map((i) => `${i.file.replace(/^p\d+-/, "")}:${i.kind}`).join(" "));

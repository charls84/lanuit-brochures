// Agrupa las imágenes con transparencia que se repiten en varias páginas (logos) y arma una hoja para nombrarlas.
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const [sharpDir, base, out] = process.argv.slice(2);
const sharp = createRequire(path.join(sharpDir, "package.json"))("sharp");
const books = ["apliques", "piso", "mesa", "descolgadas"];
const all = [];
for (const b of books) {
  const a = JSON.parse(await readFile(path.join(base, `ext-${b}`, "analisis.json"), "utf8"));
  for (const pg of a.pages) for (const i of pg.images) if (i.hash) all.push({ book: b, page: pg.page, ...i });
}
const dist = (x, y) => { let d = 0; for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) d++; return d; };
const clusters = [];
for (const img of all) {
  const c = clusters.find((c) => dist(c.rep.hash, img.hash) <= 18 && Math.abs(c.rep.w / c.rep.h - img.w / img.h) < 0.35);
  if (c) c.items.push(img); else clusters.push({ rep: img, items: [img] });
}
const logos = clusters.filter((c) => new Set(c.items.map((i) => i.book + i.page)).size >= 3 || (c.rep.kind === "logo"));
logos.forEach((c, i) => (c.id = `L${i + 1}`));
await writeFile(path.join(base, "logos.json"), JSON.stringify(logos.map((c) => ({ id: c.id, rep: `ext-${c.rep.book}/${c.rep.file}`, pages: c.items.map((i) => `${i.book}:${i.page}:${i.file}`) })), null, 1));
const cell = 170, cols = 6, rows = Math.ceil(logos.length / cols);
const tiles = await Promise.all(logos.map(async (c, i) => {
  const img = await sharp(path.join(base, `ext-${c.rep.book}`, c.rep.file)).resize(cell - 12, 60, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).png().toBuffer();
  const pages = new Set(c.items.map((x) => x.book + x.page)).size;
  const label = Buffer.from(`<svg width="${cell}" height="20"><text x="4" y="14" font-size="13" font-family="Arial">${c.id} · ${pages} pág.</text></svg>`);
  return [{ input: label, left: (i % cols) * cell, top: Math.floor(i / cols) * 90 }, { input: img, left: (i % cols) * cell + 6, top: Math.floor(i / cols) * 90 + 22 }];
}));
await sharp({ create: { width: cols * cell, height: rows * 90, channels: 3, background: "#e8e6e1" } }).composite(tiles.flat()).png().toFile(out);
console.log(logos.length, "grupos de logo");

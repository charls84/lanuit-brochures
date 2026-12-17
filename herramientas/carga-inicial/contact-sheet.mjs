import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import path from "node:path";
const [sharpDir, dir, from, to, out] = process.argv.slice(2);
const sharp = createRequire(path.join(sharpDir, "package.json"))("sharp");
const report = JSON.parse(await readFile(path.join(dir, "reporte.json"), "utf8")).filter((r) => r.page >= +from && r.page <= +to && r.file !== undefined && !(r.px === "249x84"));
const cell = 150, cols = 8, rows = Math.ceil(report.length / cols);
const tiles = await Promise.all(report.map(async (r, i) => {
  const img = await sharp(path.join(dir, r.file)).resize(cell - 10, cell - 30, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).png().toBuffer();
  const label = Buffer.from(`<svg width="${cell}" height="20"><text x="4" y="14" font-size="12" font-family="Arial">${r.file.replace(".png","")} ${r.px}</text></svg>`);
  return [{ input: img, left: (i % cols) * cell + 5, top: Math.floor(i / cols) * cell + 22 }, { input: label, left: (i % cols) * cell, top: Math.floor(i / cols) * cell }];
}));
await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: "#e8e6e1" } }).composite(tiles.flat()).png().toFile(out);
console.log(report.length, "imágenes");

// Agrega al paquete el logo más grande de cada marca y la lista de marcas en el manifiesto.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const [base, out] = process.argv.slice(2);
const BRANDS = { L2: "Modular", L3: "LedsC4", L4: "Artemide", L5: "Lodes", L6: "Zafferano", L7: "Vibia", L8: "Studio M" };
const logos = JSON.parse(readFileSync(path.join(base, "logos.json"), "utf8"));
const manifest = JSON.parse(readFileSync(path.join(out, "manifiesto.json"), "utf8"));
mkdirSync(path.join(out, "logos"), { recursive: true });
manifest.marcas = [];
for (const l of logos) {
  const name = BRANDS[l.id];
  if (!name) continue;
  let best = null, bestPx = 0;
  for (const p of l.pages) {
    const [book, , file] = p.split(":");
    const a = JSON.parse(readFileSync(path.join(base, `ext-${book}`, "analisis.json"), "utf8"));
    const img = a.pages.flatMap((x) => x.images).find((i) => i.file === file);
    if (img && img.w * img.h > bestPx) { bestPx = img.w * img.h; best = path.join(base, `ext-${book}`, file); }
  }
  const rel = `logos/${name.toLowerCase().replace(/\s+/g, "-")}.png`;
  copyFileSync(best, path.join(out, rel));
  manifest.marcas.push({ name, logo: rel });
}
writeFileSync(path.join(out, "manifiesto.json"), JSON.stringify(manifest, null, 1));
console.log(manifest.marcas.map((m) => m.name).join(", "));

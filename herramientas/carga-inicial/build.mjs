// Arma la ficha propuesta de cada página de modelo de los 4 brochures.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const [base] = process.argv.slice(2);
const RANGES = { apliques: [4, 24], piso: [4, 12], mesa: [4, 25], descolgadas: [5, 32] };
const BRANDS = { L2: "Modular", L3: "LedsC4", L4: "Artemide", L5: "Lodes", L6: "Zafferano", L7: "Vibia", L8: "Studio M" };
const logos = JSON.parse(await readFile(path.join(base, "logos.json"), "utf8"));
const brandOf = new Map();
for (const l of logos) if (BRANDS[l.id]) for (const p of l.pages) brandOf.set(p, BRANDS[l.id]);
const logoFiles = new Set(logos.flatMap((l) => l.pages));
const norm = (t) => t.toLowerCase().replace(/\s+/g, " ").trim();
const words = (t) => (t.trim().match(/\S+/g) || []).length;
const records = [];
for (const [book, [from, to]] of Object.entries(RANGES)) {
  const a = JSON.parse(await readFile(path.join(base, `ext-${book}`, "analisis.json"), "utf8"));
  for (const pg of a.pages.filter((p) => p.page >= from && p.page <= to)) {
    const key = (i) => `${book}:${pg.page}:${i.file}`;
    const brand = [...new Set(pg.images.map((i) => brandOf.get(key(i))).filter(Boolean))];
    const pics = pg.images.filter((i) => !logoFiles.has(key(i)) || !BRANDS[logos.find((l) => l.pages.includes(key(i)))?.id]);
    const amb = pics.filter((i) => i.kind === "ambiente");
    const maxArea = Math.max(0, ...amb.map((i) => i.area));
    const ambient = amb.filter((i) => i.area >= maxArea * 0.6).at(-1) ?? null; // la de encima (pintada al final)
    const pick = (k) => pics.filter((i) => i.kind === k && !(BRANDS[logos.find((l) => l.pages.includes(key(i)))?.id])).sort((x, y) => y.area - x.area)[0] ?? null;
    const product = pick("producto"), drawing = pick("dibujo");
    let designer = null, variant = null;
    if (/^dise[ñn]/i.test(pg.subtitle)) designer = pg.subtitle.replace(/^dise[ñn]\w*\s+(de|por)\s+/i, "").trim();
    else if (pg.subtitle) variant = pg.subtitle;
    const m = pg.body.match(/[Dd]ise[ñn]ad[ao] por ([A-ZÁÉÍÓÚ][\wáéíóúñü.]+(?:\s(?:y\s|de\s|De\s)?[A-ZÁÉÍÓÚ][\wáéíóúñü.]+){0,4})/);
    if (!designer && m) designer = m[1].replace(/,$/, "");
    const flags = [];
    if (/^[a-záéíóúñ]/.test(pg.body)) flags.push("texto cortado al inicio");
    if (!pg.body) flags.push("sin texto");
    if (words(pg.body) > 45) flags.push(`${words(pg.body)} palabras`);
    if (!brand.length) flags.push("marca sin identificar");
    if (brand.length > 1) flags.push(`varias marcas: ${brand.join(", ")}`);
    if (!ambient) flags.push("sin foto de ambiente");
    else if (ambient.w < 430 || ambient.h < 430) flags.push(`foto pequeña ${ambient.px}`);
    records.push({ book, page: pg.page, name: pg.title, variant, designer, brand: brand[0] ?? null, body: pg.body, ambient: ambient && `ext-${book}/${ambient.file}`, ambientPx: ambient?.px, drawing: drawing && `ext-${book}/${drawing.file}`, product: product && `ext-${book}/${product.file}`, flags });
  }
}
const byText = new Map();
for (const r of records) if (r.body) byText.set(norm(r.body), [...(byText.get(norm(r.body)) ?? []), r]);
for (const g of byText.values()) if (g.length > 1) for (const r of g) r.flags.push(`mismo texto que ${g.filter((o) => o !== r).map((o) => `${o.name} (${o.book})`).join(", ")}`);
await writeFile(path.join(base, "fichas.json"), JSON.stringify(records, null, 1));
console.log("fichas:", records.length, "| con marca:", records.filter((r) => r.brand).length, "| con ambiente:", records.filter((r) => r.ambient).length, "| con dibujo:", records.filter((r) => r.drawing).length, "| con producto:", records.filter((r) => r.product).length, "| con diseñador:", records.filter((r) => r.designer).length);
for (const r of records.filter((r) => r.flags.length)) console.log(`${r.book}:${r.page} ${r.name}${r.variant ? " " + r.variant : ""} → ${r.flags.join("; ")}`);

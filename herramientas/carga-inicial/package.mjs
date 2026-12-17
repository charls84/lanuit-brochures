// Copia las imágenes elegidas al paquete, escribe el manifiesto y arma la hoja de revisión (un solo HTML).
import { createRequire } from "node:module";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const [sharpDir, base, out] = process.argv.slice(2);
const sharp = createRequire(path.join(sharpDir, "package.json"))("sharp");
const records = JSON.parse(await readFile(path.join(base, "fichas.json"), "utf8"));
const CAT = { apliques: "apliques", piso: "piso", mesa: "mesa", descolgadas: "descolgadas" };
const LABEL = { apliques: "Apliques", piso: "Piso", mesa: "Mesa", descolgadas: "Descolgadas" };
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const fichas = [];
const cards = [];
for (const r of records) {
  const id = `${r.book}-${String(r.page).padStart(2, "0")}`;
  const files = {};
  const thumbs = {};
  for (const k of ["ambient", "drawing", "product"]) {
    if (!r[k]) continue;
    const name = `${id}-${{ ambient: "ambiente", drawing: "dibujo", product: "producto" }[k]}.png`;
    await copyFile(path.join(base, r[k]), path.join(out, "imagenes", name));
    files[k] = `imagenes/${name}`;
    const t = await sharp(path.join(base, r[k])).resize(220, 220, { fit: "inside" }).flatten({ background: "#ffffff" }).jpeg({ quality: 70 }).toBuffer();
    thumbs[k] = `data:image/jpeg;base64,${t.toString("base64")}`;
  }
  fichas.push({ id, category: CAT[r.book], name: r.name, variant: r.variant, brand: r.brand, designer: r.designer, body: r.body, images: { ambiente: files.ambient ?? null, dibujo: files.drawing ?? null, producto: files.product ?? null }, ambientPx: r.ambientPx, source: `${LABEL[r.book]} noviembre, página ${r.page}`, flags: r.flags });
  const img = (k, label) => (thumbs[k] ? `<figure><img src="${thumbs[k]}" alt=""><figcaption>${label}</figcaption></figure>` : `<figure class="none"><span>Sin ${label.toLowerCase()}</span></figure>`);
  cards.push(`<article class="${r.flags.length ? "warn" : ""}"><header><span class="src">${LABEL[r.book]} · pág. ${r.page}</span><h2>${esc(r.name)}${r.variant ? ` <small>${esc(r.variant)}</small>` : ""}</h2><p class="meta">${esc(r.brand ?? "Marca sin identificar")}${r.designer ? ` · Diseño de ${esc(r.designer)}` : ""}${r.ambientPx ? ` · ambiente ${r.ambientPx} px` : ""}</p></header><div class="imgs">${img("ambient", "Ambiente")}${img("drawing", "Dibujo")}${img("product", "Producto")}</div><p class="body">${esc(r.body) || "<em>Sin texto</em>"}</p>${r.flags.length ? `<ul class="flags">${r.flags.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}</article>`);
}
await writeFile(path.join(out, "manifiesto.json"), JSON.stringify({ version: 1, creado: new Date().toISOString(), origen: "Brochures de noviembre 2026 (Canva)", fichas }, null, 1));
const counts = Object.entries(LABEL).map(([k, v]) => `${v}: ${records.filter((r) => r.book === k).length}`).join(" · ");
const flagged = records.filter((r) => r.flags.length).length;
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Carga inicial · revisión de fichas</title><style>
body{font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;margin:0;background:#f6f5f3;color:#171717}
.top{background:#171717;color:#fff;padding:20px 24px}.top h1{margin:0;font-size:22px}.top p{margin:6px 0 0;color:rgba(255,255,255,.75)}
.bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e3e1dc;padding:10px 24px;display:flex;gap:8px;flex-wrap:wrap;z-index:1}
.bar button{font:inherit;padding:6px 12px;border-radius:99px;border:1px solid #e3e1dc;background:#fff;cursor:pointer}.bar button[aria-pressed=true]{background:#171717;color:#fff}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:14px;padding:18px 24px}
article{background:#fff;border:1px solid #e3e1dc;border-radius:10px;padding:14px;display:grid;gap:8px}article.warn{border-color:#e8cf94}
.src{font-size:12px;color:#66635d}h2{margin:2px 0 0;font-size:18px}h2 small{font-weight:400;color:#66635d}.meta{margin:0;color:#66635d;font-size:13px}
.imgs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}figure{margin:0;background:#f1efeb;border-radius:6px;aspect-ratio:1;display:grid;place-items:center;overflow:hidden;position:relative}
figure img{max-width:100%;max-height:100%;object-fit:contain}figcaption{position:absolute;bottom:0;left:0;right:0;font-size:11px;background:rgba(255,255,255,.85);text-align:center}
figure.none span{font-size:12px;color:#8a837a}.body{margin:0;font-size:13px}.flags{margin:0;padding:8px 10px 8px 26px;background:#fbefd5;color:#5c3d00;border-radius:6px;font-size:12.5px}
</style></head><body><div class="top"><h1>Carga inicial · revisión de fichas</h1><p>${records.length} fichas sacadas de los 4 brochures de noviembre (${counts}). ${flagged} tienen avisos para revisar. Las fotos son las del PDF de Canva: sirven de provisionales hasta tener las originales.</p></div>
<div class="bar" role="group" aria-label="Filtrar"><button aria-pressed="true" data-f="todas">Todas</button><button aria-pressed="false" data-f="warn">Con avisos (${flagged})</button>${Object.entries(LABEL).map(([k, v]) => `<button aria-pressed="false" data-f="${k}">${v}</button>`).join("")}</div>
<main>${cards.join("")}</main>
<script>const arts=[...document.querySelectorAll('article')];document.querySelectorAll('.bar button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.bar button').forEach(x=>x.setAttribute('aria-pressed',x===b));const f=b.dataset.f;arts.forEach(a=>{const src=a.querySelector('.src').textContent.toLowerCase();a.hidden=!(f==='todas'||(f==='warn'&&a.classList.contains('warn'))||src.startsWith(f))})});</script></body></html>`;
await writeFile(path.join(out, "revision.html"), html);
console.log("manifiesto:", fichas.length, "fichas; imágenes copiadas; hoja de revisión lista");

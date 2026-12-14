// Extrae las imágenes incrustadas de un PDF, página por página, con su tamaño en píxeles y en la página.
// Uso: node extract-images.mjs <pdfjs-dir> <sharp-dir> <pdf> <carpeta-salida>
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [pdfjsDir, sharpDir, pdfPath, outDir] = process.argv.slice(2);
const pdfjs = await import(pathToFileURL(path.join(pdfjsDir, "node_modules/pdfjs-dist/legacy/build/pdf.mjs")).href);
const sharp = createRequire(path.join(sharpDir, "package.json"))("sharp");
const doc = await pdfjs.getDocument({ data: new Uint8Array(await readFile(pdfPath)), isEvalSupported: false }).promise;
const OPS = pdfjs.OPS;
const mul = (m, n) => [m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1], m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3], m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5]];
const report = [];
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const vp = page.getViewport({ scale: 1 });
  const ops = await page.getOperatorList();
  let ctm = [1,0,0,1,0,0]; const stack = []; let n = 0;
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], args = ops.argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? [1,0,0,1,0,0];
    else if (fn === OPS.transform) ctm = mul(ctm, args);
    else if (fn === OPS.paintImageXObject) {
      const name = args[0];
      const img = await new Promise((res) => (name.startsWith("g_") ? page.commonObjs : page.objs).get(name, res));
      if (!img?.data && !img?.bitmap) continue;
      const w = Math.hypot(ctm[0], ctm[1]), h = Math.hypot(ctm[2], ctm[3]);
      const box = { x: Math.round(ctm[4] / vp.width * 100), y: Math.round((vp.height - ctm[5] - h) / vp.height * 100), w: Math.round(w / vp.width * 100), h: Math.round(h / vp.height * 100) };
      const channels = img.kind === 3 ? 4 : img.kind === 2 ? 3 : 1;
      const file = `p${String(p).padStart(2, "0")}-${++n}.png`;
      if (img.data && channels > 1) {
        await sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels } }).png().toFile(path.join(outDir, file));
      } else continue;
      report.push({ page: p, file, px: `${img.width}x${img.height}`, alpha: channels === 4, box });
    }
  }
}
await writeFile(path.join(outDir, "reporte.json"), JSON.stringify(report, null, 1));
for (const r of report) console.log(r.page, r.file, r.px, r.alpha ? "alfa" : "", `x${r.box.x} y${r.box.y} ${r.box.w}%x${r.box.h}%`);

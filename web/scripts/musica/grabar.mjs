/**
 * Graba las piezas de `piezas.ts` en `public/musica/*.aac` con el Chrome instalado en este equipo.
 *
 *   node scripts/musica/grabar.mjs            todas
 *   node scripts/musica/grabar.mjs lounge     solo una
 *
 * Iguala el volumen entre pistas y muestra la medición de cada una.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../../public/musica");
const chrome = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const wanted = process.argv.slice(2);

const source = await readFile(path.join(here, "piezas.ts"), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { target: "ES2022", module: "ESNext" } }).outputText.replace(/^export /gm, "");

await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 600_000 });
const page = await browser.newPage();
// El codificador solo existe en páginas seguras; localhost lo es aunque nada responda: se intercepta.
await page.setRequestInterception(true);
page.on("request", (r) => r.respond({ status: 200, contentType: "text/html", body: "<title>grabar</title>" }));
await page.goto("http://localhost/");

for (const key of wanted.length ? wanted : ["lounge", "atardecer", "medianoche"]) {
  const recorded = await page.evaluate(
    async (code, key) => {
      let seed = [...key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
      Math.random = () => {
        seed = (seed + 0x6d2b79f5) >>> 0;
        let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
      };
      const tracks = new Function(`${code}; return TRACKS;`)();
      const rate = 48000;
      const sized = new OfflineAudioContext(2, 128, rate);
      const { seconds, bars } = tracks[key](sized, sized.destination);
      const start = 0.1;
      const total = start + seconds * bars + 5;

      const ctx = new OfflineAudioContext(2, Math.ceil(total * rate), rate);
      // Une la mezcla sin aplastarla.
      const glue = ctx.createDynamicsCompressor();
      glue.threshold.value = -20;
      glue.ratio.value = 2;
      glue.attack.value = 0.02;
      glue.release.value = 0.25;
      glue.connect(ctx.destination);
      const track = tracks[key](ctx, glue);
      track.bar(0, start);
      // Cada compás se escribe justo antes de sonar; escribirlos todos de una vez es muchísimo más lento.
      for (let i = 1; i < bars; i++) {
        const at = start + i * seconds;
        void ctx.suspend(at - 0.05).then(() => {
          track.bar(i, at);
          void ctx.resume();
        });
      }
      const audio = await ctx.startRendering();
      const channels = [audio.getChannelData(0), audio.getChannelData(1)];

      // Volumen percibido: sin los graves profundos, que casi no se oyen en un portátil o un celular.
      let power = 0;
      let peak = 0;
      for (const data of channels) {
        let low1 = 0;
        let low2 = 0;
        for (const v of data) {
          low1 += (v - low1) * 0.0156;
          const a = v - low1;
          low2 += (a - low2) * 0.0156;
          power += (a - low2) ** 2;
          peak = Math.max(peak, Math.abs(v));
        }
      }
      const heard = Math.sqrt(power / (2 * audio.length));
      const gain = Math.min(10 ** (-24.3 / 20) / heard, 0.84 / peak);
      for (const data of channels) for (let i = 0; i < data.length; i++) data[i] *= gain;

      const chunks = [];
      let failed = null;
      const encoder = new AudioEncoder({
        output: (chunk) => {
          const bytes = new Uint8Array(chunk.byteLength);
          chunk.copyTo(bytes);
          chunks.push(bytes);
        },
        error: (e) => (failed = e),
      });
      const config = { codec: "mp4a.40.2", sampleRate: rate, numberOfChannels: 2, bitrate: 128000, aac: { format: "adts" } };
      if (!(await AudioEncoder.isConfigSupported(config)).supported) throw new Error("Este Chrome no puede codificar AAC");
      encoder.configure(config);
      const block = 4800;
      for (let i = 0; i < audio.length; i += block) {
        const n = Math.min(block, audio.length - i);
        const data = new Float32Array(n * 2);
        data.set(channels[0].subarray(i, i + n), 0);
        data.set(channels[1].subarray(i, i + n), n);
        encoder.encode(new AudioData({ format: "f32-planar", sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / rate) * 1e6), data }));
      }
      await encoder.flush();
      if (failed) throw failed;
      const file = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
      chunks.reduce((at, c) => (file.set(c, at), at + c.length), 0);
      let text = "";
      for (let i = 0; i < file.length; i += 32768) text += String.fromCharCode(...file.subarray(i, i + 32768));
      const db = (v) => (20 * Math.log10(v)).toFixed(1);
      return { file: btoa(text), total, peak: db(peak * gain), heard: db(heard * gain) };
    },
    code,
    key,
  );
  const bytes = Buffer.from(recorded.file, "base64");
  await writeFile(path.join(out, `${key}.aac`), bytes);
  console.log(`${key}: ${Math.round(recorded.total)} s, ${(bytes.length / 1e6).toFixed(1)} MB, volumen ${recorded.heard} dB, pico ${recorded.peak} dB`);
}
await browser.close();

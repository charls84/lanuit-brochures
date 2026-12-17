/**
 * Prepara la música de los brochures: toma los originales descargados de Mixkit y deja en `public/musica`
 * archivos livianos, con el mismo volumen y con entrada y salida suaves para que se repitan sin cortes.
 *
 *   node scripts/musica/preparar.mjs ../docs/musica-opciones
 *
 * Usa el Chrome instalado en este equipo. Los originales no van en el repositorio. Para agregar una pista,
 * se suma aquí y en `src/features/brochure/music.ts`. Autores y licencia: `docs/musica.md`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const FILES = {
  "romantic-02": "11 Romantic 02 - Lily J.mp3",
  majestic: "3 Majestic - Diego Nava.mp3",
  "see-line-funk": "6 See Line Funk - Alejandro Magana.mp3",
  "hip-hop-01": "14 Hip Hop 01 - Lily J.mp3",
  "hip-hop-two": "15 Hip Hop Two - Francisco Alvear.mp3",
};

const from = process.argv[2];
if (!from) throw new Error("Indica la carpeta con los originales.");
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public/musica");
const chrome = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 600_000 });
const page = await browser.newPage();
// El codificador solo existe en páginas seguras; localhost lo es, y no hace falta que nada responda: se intercepta.
await page.setRequestInterception(true);
page.on("request", (r) => r.respond({ status: 200, contentType: "text/html", body: "<title>preparar</title>" }));
await page.goto("http://localhost/");

for (const [key, file] of Object.entries(FILES)) {
  const original = await readFile(path.join(from, file));
  const result = await page.evaluate(async (base64) => {
    const rate = 48000;
    const audio = await new OfflineAudioContext(2, rate, rate).decodeAudioData(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer);
    const source = [0, 1].map((c) => audio.getChannelData(Math.min(c, audio.numberOfChannels - 1)));

    // Sin el silencio del comienzo y del final.
    const loud = (i) => Math.abs(source[0][i]) > 0.002 || Math.abs(source[1][i]) > 0.002;
    let a = 0;
    let b = audio.length - 1;
    while (a < b && !loud(a)) a++;
    while (b > a && !loud(b)) b--;
    const channels = source.map((d) => d.slice(a, b + 1));
    const length = channels[0].length;

    // Volumen percibido: sin los graves profundos, que casi no se oyen en un portátil o un celular.
    let power = 0;
    let peak = 0;
    for (const data of channels) {
      let low1 = 0;
      let low2 = 0;
      for (const v of data) {
        low1 += (v - low1) * 0.0156;
        const x = v - low1;
        low2 += (x - low2) * 0.0156;
        power += (x - low2) ** 2;
        peak = Math.max(peak, Math.abs(v));
      }
    }
    const heard = Math.sqrt(power / (2 * length));
    const gain = Math.min(10 ** (-24.3 / 20) / heard, 0.84 / peak);
    const fadeIn = rate * 1.2;
    const fadeOut = rate * 3;
    for (const data of channels) for (let i = 0; i < length; i++) data[i] *= gain * Math.min(1, i / fadeIn, (length - 1 - i) / fadeOut);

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
    const config = { codec: "mp4a.40.2", sampleRate: rate, numberOfChannels: 2, bitrate: 160000, aac: { format: "adts" } };
    if (!(await AudioEncoder.isConfigSupported(config)).supported) throw new Error("Este Chrome no puede codificar AAC");
    encoder.configure(config);
    const block = 4800;
    for (let i = 0; i < length; i += block) {
      const n = Math.min(block, length - i);
      const data = new Float32Array(n * 2);
      data.set(channels[0].subarray(i, i + n), 0);
      data.set(channels[1].subarray(i, i + n), n);
      encoder.encode(new AudioData({ format: "f32-planar", sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / rate) * 1e6), data }));
    }
    await encoder.flush();
    if (failed) throw failed;
    let text = "";
    for (const c of chunks) text += String.fromCharCode(...c);
    const db = (v) => (20 * Math.log10(v)).toFixed(1);
    return { file: btoa(text), seconds: length / rate, heard: db(heard * gain), peak: db(peak * gain) };
  }, original.toString("base64"));
  const bytes = Buffer.from(result.file, "base64");
  await writeFile(path.join(out, `${key}.aac`), bytes);
  console.log(`${key}: ${Math.round(result.seconds)} s, ${(bytes.length / 1e6).toFixed(1)} MB, volumen ${result.heard} dB, pico ${result.peak} dB`);
}
await browser.close();

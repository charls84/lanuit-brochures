import "server-only";
import sharp from "sharp";
import type { ImageKind } from "./sizes";

export type ProcessedImage = {
  width: number;
  height: number;
  bytes: number;
  mime: string;
  /** Versión para el PDF: a la medida máxima que usa el brochure, a 150 ppp. */
  print: { buffer: Buffer; contentType: string; ext: string };
  /** Versión liviana para el link y la plataforma. */
  screen: { buffer: Buffer; contentType: string; ext: string };
};

/** Lado más largo de cada versión. 1800 px cubre una página A4 completa a 150 ppp. */
const PRINT_LONG_SIDE: Record<ImageKind, number> = { ambiente: 1800, dibujo: 1200, producto: 1000, logo: 800, portada: 1800 };
const SCREEN_LONG_SIDE = 1400;

/**
 * Lee las medidas reales de la foto (ya girada según su orientación EXIF) y crea las dos versiones.
 * Los dibujos, las fotos de producto y los logos conservan la transparencia (PNG); las fotos de ambiente van en JPEG.
 */
export async function processImage(original: Buffer, kind: ImageKind): Promise<ProcessedImage> {
  // Los logos suelen venir con mucho margen vacío: se recorta para que se vean a su tamaño en la página.
  const input = kind === "logo" ? await sharp(original, { failOn: "error" }).rotate().trim().toBuffer() : original;
  const base = sharp(input, { failOn: "error" }).rotate();
  const meta = await base.metadata();
  const swap = (meta.orientation ?? 1) >= 5;
  const width = (swap ? meta.height : meta.width) ?? 0;
  const height = (swap ? meta.width : meta.height) ?? 0;
  if (!width || !height) throw new Error("No se pudieron leer las medidas de la imagen.");

  const printSide = PRINT_LONG_SIDE[kind];
  const resizeTo = (side: number) => base.clone().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true });

  const print =
    kind === "ambiente" || kind === "portada"
      ? { buffer: await resizeTo(printSide).flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(), contentType: "image/jpeg", ext: "jpg" }
      : { buffer: await resizeTo(printSide).png({ compressionLevel: 9 }).toBuffer(), contentType: "image/png", ext: "png" };

  const screen = { buffer: await resizeTo(SCREEN_LONG_SIDE).webp({ quality: 78 }).toBuffer(), contentType: "image/webp", ext: "webp" };

  return { width, height, bytes: original.byteLength, mime: meta.format ? `image/${meta.format}` : "image/*", print, screen };
}

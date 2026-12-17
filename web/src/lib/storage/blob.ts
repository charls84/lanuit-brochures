import "server-only";
import { put } from "@vercel/blob";

/**
 * Almacenamiento de archivos (Vercel Blob). En staging la aplicación se autentica con Vercel
 * (BLOB_STORE_ID + identidad del despliegue); no hay token de escritura de larga duración.
 */
export function storageConfigured(): boolean {
  return Boolean(process.env.BLOB_STORE_ID);
}

/** Parte del dominio público que identifica al almacén de este ambiente. */
function storeHostPrefix(): string | null {
  const id = process.env.BLOB_STORE_ID;
  if (!id) return null;
  return id.replace(/^store_/, "").toLowerCase();
}

/**
 * Confirma que una dirección pertenece al almacén de este ambiente y a la carpeta esperada.
 * Evita que la aplicación descargue o registre archivos de otro lugar.
 */
export function isOwnBlobUrl(url: string, expectedPrefix: string): boolean {
  const prefix = storeHostPrefix();
  if (!prefix) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === `${prefix}.public.blob.vercel-storage.com` &&
      decodeURIComponent(parsed.pathname).startsWith(`/${expectedPrefix}`)
    );
  } catch {
    return false;
  }
}

export async function putPublic(pathname: string, body: Buffer, contentType: string): Promise<string> {
  const result = await put(pathname, body, { access: "public", contentType, addRandomSuffix: false });
  return result.url;
}

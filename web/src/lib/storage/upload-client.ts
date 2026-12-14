import { uploadPresigned } from "@vercel/blob/client";

/** Reglas de las imágenes que se suben desde el navegador. Las mismas valida /api/subidas. */
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Revisa el archivo antes de subirlo. Devuelve el mensaje para la persona, o null si está bien. */
export function checkImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return "Ese archivo no es una imagen JPG, PNG o WebP.";
  if (file.size > MAX_UPLOAD_BYTES) return "La imagen pesa más de 30 MB. Expórtala más liviana y vuelve a subirla.";
  return null;
}

/**
 * Sube la imagen original directo al almacenamiento con un permiso firmado por /api/subidas.
 * `folder` es la carpeta permitida (por ejemplo "fichas/<id>/ambiente" o "marcas/<id>/logo").
 */
export async function uploadImage({
  file,
  folder,
  payload,
  onProgress,
}: {
  file: File;
  folder: string;
  payload: Record<string, string>;
  onProgress: (percent: number) => void;
}): Promise<string> {
  const pathname = `${folder}-${Date.now()}-original.${EXT[file.type]}`;
  const blob = await uploadPresigned(pathname, file, {
    access: "public",
    contentType: file.type,
    handleUploadUrl: "/api/subidas",
    clientPayload: JSON.stringify(payload),
    onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
  });
  return blob.url;
}

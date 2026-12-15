import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { PHOTO_KINDS, type PhotoKind } from "@/lib/images/sizes";
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from "@/lib/storage/upload-client";

const payloadSchema = z.union([
  z.object({ fichaId: z.string().uuid(), kind: z.enum(PHOTO_KINDS as [PhotoKind, ...PhotoKind[]]) }),
  z.object({ brandId: z.string().uuid(), kind: z.literal("logo") }),
  z.object({ brochureId: z.string().uuid(), kind: z.literal("portada") }),
  z.object({ target: z.literal("lanuit"), kind: z.literal("logo") }),
  z.object({ target: z.literal("biblioteca"), kind: z.literal("portada") }),
]);

/** Carpeta permitida y verificación de que el dueño (ficha, marca o brochure) existe. El logo de La Nuit va en ajustes/. */
async function folderFor(payload: z.infer<typeof payloadSchema>): Promise<string> {
  const database = db();
  if ("fichaId" in payload) {
    const [row] = await database.select({ id: schema.fichas.id }).from(schema.fichas).where(eq(schema.fichas.id, payload.fichaId)).limit(1);
    if (!row) throw new Error("La ficha no existe.");
    return `fichas/${payload.fichaId}/${payload.kind}-`;
  }
  if ("target" in payload) return payload.target === "biblioteca" ? "biblioteca/foto-" : "ajustes/logo-";
  if ("brochureId" in payload) {
    const [row] = await database.select({ id: schema.brochures.id }).from(schema.brochures).where(eq(schema.brochures.id, payload.brochureId)).limit(1);
    if (!row) throw new Error("El brochure no existe.");
    return `brochures/${payload.brochureId}/portada-`;
  }
  const [row] = await database.select({ id: schema.brands.id }).from(schema.brands).where(eq(schema.brands.id, payload.brandId)).limit(1);
  if (!row) throw new Error("La marca no existe.");
  return `marcas/${payload.brandId}/logo-`;
}

/**
 * Entrega al navegador un permiso firmado para subir una imagen directamente al almacenamiento,
 * sin pasar por el servidor (que acepta como máximo 4,5 MB por solicitud).
 * El permiso solo vale para la carpeta de esa ficha o marca, para imágenes, y por 10 minutos.
 *
 * Exige sesión de administrador (en staging sin configurar, la protección de Vercel).
 */
export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 });
  }
  const body = (await request.json()) as HandleUploadPresignedBody;

  try {
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        const payload = payloadSchema.parse(JSON.parse(clientPayload ?? "{}"));
        if (!pathname.startsWith(await folderFor(payload))) throw new Error("Ruta de archivo no permitida.");

        const validUntil = Date.now() + 10 * 60 * 1000;
        const limits = { allowedContentTypes: ALLOWED_IMAGE_TYPES, maximumSizeInBytes: MAX_UPLOAD_BYTES, validUntil };
        const token = await issueSignedToken({ pathname, operations: ["put"], ...limits });
        return { token, urlOptions: { ...limits, addRandomSuffix: false } };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[subidas]", error);
    return NextResponse.json({ error: "No se pudo autorizar la subida." }, { status: 400 });
  }
}

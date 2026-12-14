import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db/client";
import { PHOTO_KINDS, type PhotoKind } from "@/lib/images/sizes";

const MAX_BYTES = 30 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const payloadSchema = z.object({
  fichaId: z.string().uuid(),
  kind: z.enum(PHOTO_KINDS as [PhotoKind, ...PhotoKind[]]),
});

/**
 * Entrega al navegador un permiso firmado para subir una foto directamente al almacenamiento,
 * sin pasar por el servidor (que acepta como máximo 4,5 MB por solicitud).
 * El permiso solo vale para la carpeta de esa ficha, para imágenes, y por 10 minutos.
 *
 * Fase 1: cualquiera que pueda abrir staging puede subir fotos (staging pide sesión de Vercel).
 * Antes de producción hay que exigir inicio de sesión aquí.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadPresignedBody;

  try {
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        const payload = payloadSchema.parse(JSON.parse(clientPayload ?? "{}"));
        if (!pathname.startsWith(`fichas/${payload.fichaId}/${payload.kind}-`)) {
          throw new Error("Ruta de archivo no permitida.");
        }
        const [ficha] = await db().select({ id: schema.fichas.id }).from(schema.fichas).where(eq(schema.fichas.id, payload.fichaId)).limit(1);
        if (!ficha) throw new Error("La ficha no existe.");

        const validUntil = Date.now() + 10 * 60 * 1000;
        const token = await issueSignedToken({ pathname, operations: ["put"], allowedContentTypes: ALLOWED_TYPES, maximumSizeInBytes: MAX_BYTES, validUntil });
        return { token, urlOptions: { allowedContentTypes: ALLOWED_TYPES, maximumSizeInBytes: MAX_BYTES, validUntil, addRandomSuffix: false } };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[subidas]", error);
    return NextResponse.json({ error: "No se pudo autorizar la subida." }, { status: 400 });
  }
}

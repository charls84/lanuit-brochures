import { createHmac, timingSafeEqual } from "node:crypto";
import { authSecret } from "./config";

/**
 * Permiso interno para que el generador de PDF abra la vista de impresión de un brochure sin sesión.
 * Vale solo para ese brochure y por pocos minutos: "<vence>.<firma>".
 */
const TTL_MS = 5 * 60 * 1000;

function sign(secret: string, slug: string, expires: number): string {
  return createHmac("sha256", `${secret}:pdf`).update(`${slug}.${expires}`).digest("base64url");
}

export function createPrintToken(slug: string): string | null {
  const secret = authSecret();
  if (!secret) return null;
  const expires = Date.now() + TTL_MS;
  return `${expires}.${sign(secret, slug, expires)}`;
}

export function verifyPrintToken(slug: string, token: string | null): boolean {
  const secret = authSecret();
  if (!secret || !token) return false;
  const [rawExpires, signature] = token.split(".");
  const expires = Number(rawExpires);
  if (!Number.isFinite(expires) || expires < Date.now() || !signature) return false;
  const expected = Buffer.from(sign(secret, slug, expires));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

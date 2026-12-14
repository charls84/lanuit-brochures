import "server-only";
import { Google } from "arctic";

/** Cliente de Google para la dirección desde la que se entró (staging, producción o el computador). */
export function googleClient(origin: string): Google {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Faltan GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET.");
  return new Google(id, secret, `${origin}/api/auth/callback/google`);
}

/**
 * Solo rutas internas: evita que "volver" lleve a otro sitio.
 * Los navegadores tratan "\\" como "/" y saltan tabulaciones, así que "/\\otro.com" saldría del sitio: se rechaza
 * cualquier barra invertida o carácter de control y se confirma que la dirección resuelta siga en este origen.
 */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/api/")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  try {
    const base = "https://interno.invalid";
    const url = new URL(value, base);
    return url.origin === base ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}

export const STATE_COOKIE = "lanuit_oauth_state";
export const VERIFIER_COOKIE = "lanuit_oauth_verifier";
export const RETURN_COOKIE = "lanuit_oauth_volver";

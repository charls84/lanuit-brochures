import "server-only";
import { Google } from "arctic";

/** Cliente de Google para la dirección desde la que se entró (staging, producción o el computador). */
export function googleClient(origin: string): Google {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Faltan GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET.");
  return new Google(id, secret, `${origin}/api/auth/callback/google`);
}

/** Solo rutas internas: evita que "volver" lleve a otro sitio. */
export function safeReturnPath(value: string | null | undefined): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/api/") ? value : "/";
}

export const STATE_COOKIE = "lanuit_oauth_state";
export const VERIFIER_COOKIE = "lanuit_oauth_verifier";
export const RETURN_COOKIE = "lanuit_oauth_volver";

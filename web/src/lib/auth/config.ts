/**
 * Configuración del inicio de sesión. Todo sale de variables de entorno que se cargan en Vercel:
 * - AUTH_SECRET: clave para cifrar la sesión y firmar permisos internos (32 caracteres o más).
 * - GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET: cliente OAuth de Google Cloud.
 * - ADMIN_EMAILS: correos de Google que pueden entrar, separados por comas. Todos son administradores.
 *
 * Se puede leer desde el proxy y desde el servidor (no usa APIs de Next).
 */
export const SESSION_COOKIE = "lanuit_sesion";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export function authSecret(): string | null {
  const secret = process.env.AUTH_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && adminEmails().includes(email!.trim().toLowerCase());
}

/** ¿Están todas las piezas para entrar con Google? */
export function authConfigured(): boolean {
  return Boolean(authSecret() && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && adminEmails().length > 0);
}

/**
 * Sin configuración: en staging y en el computador la app sigue abierta (staging ya pide sesión de Vercel);
 * en producción todo queda cerrado hasta configurar el inicio de sesión.
 */
export function openWithoutAuth(): boolean {
  return !authConfigured() && process.env.VERCEL_ENV !== "production";
}

export type SessionData = { email: string; name: string };

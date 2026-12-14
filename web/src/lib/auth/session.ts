import "server-only";
import { sealData, unsealData } from "iron-session";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, authSecret, isAdminEmail, openWithoutAuth, type SessionData } from "./config";

/** Lee la sesión de la cookie cifrada. Si el correo ya no está autorizado, no hay sesión. */
export async function getSession(): Promise<SessionData | null> {
  const secret = authSecret();
  const sealed = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!secret || !sealed) return null;
  try {
    const data = await unsealData<Partial<SessionData>>(sealed, { password: secret, ttl: SESSION_TTL_SECONDS });
    return data.email && isAdminEmail(data.email) ? { email: data.email, name: data.name ?? data.email } : null;
  } catch {
    return null;
  }
}

export async function createSession(data: SessionData): Promise<void> {
  const secret = authSecret();
  if (!secret) throw new Error("Falta AUTH_SECRET.");
  const sealed = await sealData(data, { password: secret, ttl: SESSION_TTL_SECONDS });
  (await cookies()).set(SESSION_COOKIE, sealed, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export class NotAuthorizedError extends Error {
  constructor() {
    super("Tu sesión terminó. Vuelve a entrar.");
  }
}

/**
 * Para acciones y rutas que cambian datos: exige una sesión de administrador.
 * Sin configuración en staging o en el computador deja pasar (staging ya pide sesión de Vercel).
 */
export async function requireAdmin(): Promise<SessionData> {
  if (openWithoutAuth()) return { email: "sin-sesion", name: "Sin inicio de sesión" };
  const session = await getSession();
  if (!session) throw new NotAuthorizedError();
  return session;
}

/** Versión para acciones que devuelven { ok, message }: null si puede seguir, o el resultado de error. */
export async function adminOrError(): Promise<{ ok: false; message: string } | null> {
  try {
    await requireAdmin();
    return null;
  } catch (error) {
    return { ok: false, message: error instanceof NotAuthorizedError ? error.message : "No pudimos revisar tu sesión. Vuelve a entrar." };
  }
}

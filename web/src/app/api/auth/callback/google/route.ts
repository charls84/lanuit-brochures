import { decodeIdToken } from "arctic";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/auth/config";
import { RETURN_COOKIE, STATE_COOKIE, VERIFIER_COOKIE, googleClient, safeReturnPath } from "@/lib/auth/google";
import { createSession } from "@/lib/auth/session";

/**
 * Paso 2: Google vuelve aquí. Se valida el estado, se cambia el código por los datos de la cuenta
 * y solo entra un correo verificado que esté en ADMIN_EMAILS.
 */
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  const verifier = jar.get(VERIFIER_COOKIE)?.value;
  const back = safeReturnPath(jar.get(RETURN_COOKIE)?.value);
  for (const name of [STATE_COOKIE, VERIFIER_COOKIE, RETURN_COOKIE]) jar.delete(name);

  const fail = (reason: string) => NextResponse.redirect(new URL(`/entrar?error=${reason}`, request.url));
  const { searchParams, origin } = request.nextUrl;
  if (searchParams.get("error")) return fail("cancelado");

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  if (!code || !state || !expected || !verifier || state !== expected) return fail("vencido");

  try {
    const tokens = await googleClient(origin).validateAuthorizationCode(code, verifier);
    // El token llega directo de Google por HTTPS, así que sus datos se pueden leer sin otra verificación (OpenID Connect).
    const claims = decodeIdToken(tokens.idToken()) as { email?: string; email_verified?: boolean; name?: string };
    if (!claims.email || !claims.email_verified || !isAdminEmail(claims.email)) return fail("sin-acceso");

    await createSession({ email: claims.email.toLowerCase(), name: claims.name ?? claims.email });
    return NextResponse.redirect(new URL(back, request.url));
  } catch (error) {
    console.error("[entrar con Google]", error);
    return fail("google");
  }
}

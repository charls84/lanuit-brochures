import { generateCodeVerifier, generateState } from "arctic";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { authConfigured } from "@/lib/auth/config";
import { RETURN_COOKIE, STATE_COOKIE, VERIFIER_COOKIE, googleClient, safeReturnPath } from "@/lib/auth/google";

/** Paso 1: lleva a la pantalla de Google. Guarda el estado y el verificador PKCE por 10 minutos. */
export async function GET(request: NextRequest) {
  if (!authConfigured()) return NextResponse.redirect(new URL("/entrar?error=sin-configurar", request.url));

  const state = generateState();
  const verifier = generateCodeVerifier();
  const url = googleClient(request.nextUrl.origin).createAuthorizationURL(state, verifier, ["openid", "email", "profile"]);
  url.searchParams.set("prompt", "select_account");

  const jar = await cookies();
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 600 };
  jar.set(STATE_COOKIE, state, options);
  jar.set(VERIFIER_COOKIE, verifier, options);
  jar.set(RETURN_COOKIE, safeReturnPath(request.nextUrl.searchParams.get("volver")), options);
  return NextResponse.redirect(url);
}

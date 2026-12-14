import { NextResponse, type NextRequest } from "next/server";
import { destroySession } from "@/lib/auth/session";

/** Cierra la sesión. Solo por POST y solo desde la propia aplicación, para que otro sitio no pueda sacar a nadie. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  await destroySession();
  return NextResponse.redirect(new URL("/entrar?salio=1", request.url), 303);
}

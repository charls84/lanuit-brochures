import { NextResponse, type NextRequest } from "next/server";
import { destroySession } from "@/lib/auth/session";

/** Cierra la sesión. Solo por POST, para que un enlace externo no pueda sacar a nadie. */
export async function POST(request: NextRequest) {
  await destroySession();
  return NextResponse.redirect(new URL("/entrar?salio=1", request.url), 303);
}

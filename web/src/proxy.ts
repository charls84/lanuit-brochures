import { unsealData } from "iron-session";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, authConfigured, authSecret, isAdminEmail, openWithoutAuth, type SessionData } from "@/lib/auth/config";
import { verifyPrintToken } from "@/lib/auth/print-token";

/**
 * Cierra la plataforma: sin sesión de administrador solo se ve la pantalla de entrar, el link del
 * cliente y su PDF. Es un filtro rápido con la cookie; cada acción que cambia datos vuelve a revisar la sesión.
 */
// El manifiesto y la página sin conexión de la aplicación instalada también: el navegador los pide sin sesión.
const PUBLIC = [/^\/manifest\.webmanifest$/, /^\/sin-conexion\.html$/, /^\/entrar$/, /^\/api\/auth\//, /^\/b\/[^/]+$/, /^\/api\/brochures\/[^/]+\/pdf$/];

async function hasSession(request: NextRequest): Promise<boolean> {
  const secret = authSecret();
  const sealed = request.cookies.get(SESSION_COOKIE)?.value;
  if (!secret || !sealed) return false;
  try {
    const data = await unsealData<Partial<SessionData>>(sealed, { password: secret, ttl: SESSION_TTL_SECONDS });
    return isAdminEmail(data.email);
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (openWithoutAuth() || PUBLIC.some((re) => re.test(pathname))) return NextResponse.next();

  // El generador de PDF entra a la vista de impresión con un permiso que vence en minutos.
  const print = pathname.match(/^\/print\/([^/]+)$/);
  if (print && verifyPrintToken(decodeURIComponent(print[1]), searchParams.get("t"))) return NextResponse.next();

  if (authConfigured() && (await hasSession(request))) return NextResponse.next();

  // Acciones del servidor: cada una revisa la sesión y responde con un mensaje claro ("Tu sesión terminó").
  // Si se cortaran aquí con un 401, la pantalla se rompería y se perdería lo que no se ha guardado.
  // Una acción que no existe responde 404 sin mostrar la página.
  if (request.method === "POST" && request.headers.has("next-action")) return NextResponse.next();

  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 });
  }
  const login = new URL("/entrar", request.url);
  if (pathname !== "/") login.searchParams.set("volver", pathname + request.nextUrl.search);
  if (!authConfigured()) login.searchParams.set("error", "sin-configurar");
  return NextResponse.redirect(login);
}

export const config = {
  // Todo menos archivos estáticos de Next y archivos con extensión de /public.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|txt|aac)$).*)"],
};

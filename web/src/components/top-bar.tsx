import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { LaNuitLogo } from "./la-nuit-logo";
import { NavLinks, NavLinksFallback } from "./nav-links";

/** Quién está dentro y el botón para salir. Lee la cookie, así que va dentro de Suspense. */
async function UserMenu() {
  const session = await getSession();
  if (!session) return null;
  return (
    <form action="/api/auth/salir" method="post" className="user-menu">
      <span className="user-name" title={session.email}>
        {session.name}
      </span>
      <button type="submit" className="link-btn">
        Salir
      </button>
    </form>
  );
}

/** Solo fuera de producción: avisa que lo que se haga aquí no es lo definitivo. */
function environmentLabel(): string | null {
  if (process.env.VERCEL_ENV === "production") return null;
  return process.env.VERCEL_ENV === "preview" ? "Versión de pruebas" : "Local";
}

export function TopBar() {
  const environment = environmentLabel();
  return (
    <header className="top">
      <div className="top-in">
        <Link href="/" className="wordmark" aria-label="La Nuit, ir al inicio">
          <LaNuitLogo variant="oscuro" tagline={false} />
        </Link>
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
        <div className="top-right">
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
          {environment && <span className="chip env">{environment}</span>}
        </div>
      </div>
    </header>
  );
}

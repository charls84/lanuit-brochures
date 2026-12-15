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

function environmentLabel(): string {
  switch (process.env.VERCEL_ENV) {
    case "production":
      return "Producción";
    case "preview":
      return "Staging";
    default:
      return "Computador local";
  }
}

export function TopBar() {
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
          <span className="chip env">{environmentLabel()}</span>
        </div>
      </div>
    </header>
  );
}

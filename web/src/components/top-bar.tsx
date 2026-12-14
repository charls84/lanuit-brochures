import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";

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
        <div className="row" style={{ gap: 20 }}>
          <Link href="/" className="wordmark">
            LA NUIT
          </Link>
          <nav className="nav" aria-label="Secciones">
            <Link href="/brochures">Brochures</Link>
            <Link href="/fichas">Fichas</Link>
            <Link href="/marcas">Marcas</Link>
            <Link href="/ajustes">Ajustes</Link>
          </nav>
        </div>
        <div className="row" style={{ gap: 14 }}>
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
          <span className="chip env">{environmentLabel()}</span>
        </div>
      </div>
    </header>
  );
}

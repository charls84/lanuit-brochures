import Link from "next/link";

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
        <span className="chip env">{environmentLabel()}</span>
      </div>
    </header>
  );
}

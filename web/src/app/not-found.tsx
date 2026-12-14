import Link from "next/link";

export default function NotFound() {
  return (
    <main className="signin">
      <div className="card signin-card">
        <span className="wordmark on-light">LA NUIT</span>
        <h1>No encontramos esta página</h1>
        <p className="muted">Puede que la dirección esté incompleta o que lo que buscas se haya borrado.</p>
        <Link href="/" className="btn">
          Ir al inicio
        </Link>
      </div>
    </main>
  );
}

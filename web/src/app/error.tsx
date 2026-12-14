"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="signin">
      <div className="card signin-card">
        <span className="wordmark on-light">LA NUIT</span>
        <h1>Algo falló al cargar esta pantalla</h1>
        <p className="muted">Vuelve a intentarlo. Si sigue fallando, puede que tu sesión haya terminado: vuelve a entrar.</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => retry()}>
            Volver a intentar
          </button>
          <a href="/entrar" className="btn ghost">
            Entrar de nuevo
          </a>
        </div>
      </div>
    </main>
  );
}

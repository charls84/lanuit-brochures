import { Suspense } from "react";
import { checkDatabase } from "@/lib/db/health";

const TABLE_LABELS: Record<string, string> = {
  assets: "Archivos",
  brands: "Marcas",
  fichas: "Fichas",
  settings: "Datos de La Nuit",
  brochures: "Brochures",
  brochure_items: "Modelos en brochures",
};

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

async function DatabaseStatus() {
  const health = await checkDatabase();

  if (!health.ok) {
    return (
      <div className="card">
        <div className="row">
          <h2>Base de datos</h2>
          <span className="chip warn">{health.reason === "sin-conexion" ? "Sin conexión" : "No responde"}</span>
        </div>
        <p className="muted">
          {health.reason === "sin-conexion"
            ? "Este ambiente no tiene una base de datos conectada. En el computador es normal: las claves de Neon solo están en Vercel."
            : "No pudimos consultar la base de datos. Revisa en Vercel que la base de Neon esté conectada a este ambiente y vuelve a cargar la página."}
        </p>
      </div>
    );
  }

  const ready = health.missing.length === 0;
  return (
    <div className="card">
      <div className="row">
        <h2>Base de datos</h2>
        <span className={`chip ${ready ? "ok" : "warn"}`}>{ready ? "Conectada y al día" : "Faltan tablas"}</span>
      </div>
      {ready ? (
        <p className="muted">Las tablas de la aplicación existen. Todavía están vacías: los datos llegan con la carga de los 5 modelos.</p>
      ) : (
        <p className="muted">Faltan {health.missing.join(", ")}. Se crean en el próximo despliegue de staging.</p>
      )}
      <table className="tables">
        <thead>
          <tr>
            <th>Tabla</th>
            <th>Filas</th>
          </tr>
        </thead>
        <tbody>
          {health.tables.map((t) => (
            <tr key={t.name}>
              <td>{TABLE_LABELS[t.name] ?? t.name}</td>
              <td>{t.rows}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DatabaseSkeleton() {
  return (
    <div className="card" aria-busy="true">
      <h2>Base de datos</h2>
      <div className="skeleton" />
    </div>
  );
}

export default function Home() {
  return (
    <>
      <header className="top">
        <div className="top-in">
          <span className="wordmark">LA NUIT</span>
          <span className="chip env">{environmentLabel()}</span>
        </div>
      </header>
      <main className="wrap">
        <div className="lead">
          <h1>Brochures La Nuit</h1>
          <p className="muted">
            Primera versión de la aplicación real. Por ahora comprueba que la aplicación y su base de datos funcionan. El
            brochure de muestra con 5 modelos reales llega cuando estén las fotos.
          </p>
        </div>
        <div className="grid">
          <Suspense fallback={<DatabaseSkeleton />}>
            <DatabaseStatus />
          </Suspense>
          <div className="card">
            <h2>Prototipo</h2>
            <p className="muted">El prototipo con datos de muestra sigue disponible para comparar el flujo y el diseño.</p>
            <div className="row">
              <a className="btn" href="/prototipo/index.html">
                Abrir el prototipo
              </a>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

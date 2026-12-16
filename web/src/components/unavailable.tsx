/** La plataforma no puede leer sus datos en este momento. El detalle técnico queda en el registro del servidor. */
export function Unavailable() {
  return <p className="card muted">No pudimos cargar la información. Vuelve a intentarlo en unos minutos.</p>;
}

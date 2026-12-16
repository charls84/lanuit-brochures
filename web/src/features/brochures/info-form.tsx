"use client";

import { useState, useTransition } from "react";
import { updateBrochureInfo } from "./actions";
import type { BrochureMeta } from "./model";
import type { MonthOption } from "./months";

type Props = {
  meta: BrochureMeta;
  months: MonthOption[];
  /** Su link ya se compartió alguna vez. */
  shared: boolean;
  /** Guarda lo pendiente antes de cambiar los datos. */
  before: () => Promise<boolean>;
  onDone: (message: string) => void;
  onCancel: () => void;
};

/** Cambia el cliente, el mes o el nombre de la opción sin empezar de nuevo. */
export function InfoForm({ meta, months, shared, before, onDone, onCancel }: Props) {
  const [clientName, setClientName] = useState(meta.clientName ?? "");
  const [period, setPeriod] = useState(meta.period);
  const [label, setLabel] = useState(meta.label ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      if (!(await before())) return setError("No pudimos guardar tus últimos cambios. Vuelve a intentarlo.");
      const result = await updateBrochureInfo(meta.id, meta.kind === "demanda" ? { label, clientName, period } : { label, period });
      if (result.ok) onDone(result.message);
      else setError(result.message);
    });
  }

  return (
    <form
      className="card form info-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {meta.kind === "demanda" && (
        <div className="field">
          <label htmlFor="bi-client">Nombre del cliente o proyecto</label>
          <input id="bi-client" value={clientName} maxLength={80} onChange={(e) => setClientName(e.target.value)} autoFocus />
        </div>
      )}
      <div className="field">
        <label htmlFor="bi-month">Mes del brochure</label>
        <select id="bi-month" value={period} onChange={(e) => setPeriod(e.target.value)}>
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="bi-label">Nombre de esta opción</label>
        <input id="bi-label" type="text" value={label} maxLength={40} placeholder="Por ejemplo: Con fotos del showroom" onChange={(e) => setLabel(e.target.value)} aria-describedby="bi-label-help" />
        <span className="help" id="bi-label-help">
          Para distinguirla de otras del mismo mes. Solo se ve aquí: no sale en el brochure.
        </span>
      </div>
      {shared && <span className="help">El link sigue siendo el mismo, para no romper el que ya compartiste.</span>}
      <div className="row">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Guardando…" : "Guardar datos"}
        </button>
        <button type="button" className="btn ghost" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
        {error && (
          <span className="small error-text" role="status">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}

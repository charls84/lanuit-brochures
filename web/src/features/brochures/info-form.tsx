"use client";

import { useState, useTransition } from "react";
import { useLeaveGuard } from "@/lib/leave-guard";
import { updateBrochureInfo } from "./actions";
import type { BrochureMeta } from "./model";
import { MonthPicker } from "./month-picker";
import { TypePicker } from "./type-picker";

type Props = {
  meta: BrochureMeta;
  /** Su link ya se compartió alguna vez. */
  shared: boolean;
  /** Guarda lo pendiente antes de cambiar los datos. */
  before: () => Promise<string | null>;
  onDone: (message: string) => void;
  onCancel: () => void;
};

/** Cambia el tipo, el cliente, el mes o el nombre de la opción sin empezar de nuevo. */
export function InfoForm({ meta, shared, before, onDone, onCancel }: Props) {
  const [clientName, setClientName] = useState(meta.clientName ?? "");
  const [period, setPeriod] = useState(meta.period);
  const [category, setCategory] = useState(meta.category);
  const [label, setLabel] = useState(meta.label ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function send(): Promise<{ ok: boolean; message: string }> {
    const problem = await before();
    if (problem) return { ok: false, message: problem };
    return updateBrochureInfo(meta.id, meta.kind === "demanda" ? { label, clientName, period } : { label, category, period });
  }
  function save() {
    start(async () => {
      const result = await send();
      if (result.ok) onDone(result.message);
      else setError(result.message);
    });
  }
  const changed = clientName.trim() !== (meta.clientName ?? "") || period !== meta.period || category !== meta.category || label.trim() !== (meta.label ?? "");
  useLeaveGuard(
    changed && !pending
      ? {
          kind: "cambios",
          title: "¿Guardar los datos del brochure?",
          text: "Cambiaste el tipo, el cliente, el mes o el nombre y todavía no lo guardas.",
          save: async () => {
            const result = await send();
            return result.ok ? null : result.message;
          },
          discard: onCancel,
        }
      : null,
  );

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
      {meta.kind === "mensual" && <TypePicker value={category} onChange={setCategory} />}
      <MonthPicker value={period} onChange={setPeriod} />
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

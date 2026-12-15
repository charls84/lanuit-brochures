"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { monthName, nextPeriod } from "@/features/brochure/pages";
import { duplicateBrochure, type ExistingBrochure } from "./actions";
import { ExistingNotice } from "./existing-notice";
import type { BrochureMeta } from "./model";
import type { MonthOption } from "./months";

/**
 * Copia modelos, orden y diseño en un borrador nuevo. Uno mensual pasa al mes siguiente con un clic;
 * en uno de cliente se eligen el cliente y el mes.
 */
export function DuplicateButton({ meta, months }: { meta: BrochureMeta; months: MonthOption[] }) {
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [clientName, setClientName] = useState(meta.clientName ?? "");
  const [period, setPeriod] = useState(months.some((m) => m.value === meta.period) ? meta.period : (months[0]?.value ?? meta.period));
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ExistingBrochure | null>(null);
  const monthly = meta.kind === "mensual";

  function duplicate(force = false) {
    setError(null);
    start(async () => {
      const result = await duplicateBrochure(meta.id, monthly ? {} : { clientName, period }, force);
      if (result.ok) {
        setOpen(false);
        setExisting(null);
        return router.push(`/brochures/${result.id}`);
      }
      if (result.existing) setExisting(result.existing);
      else setError(result.message);
    });
  }

  if (existing) return <ExistingNotice existing={existing} pending={pending} onForce={() => duplicate(true)} onCancel={() => setExisting(null)} />;
  if (open) {
    return (
      <form
        className="confirm-box duplicate-form"
        onSubmit={(e) => {
          e.preventDefault();
          duplicate();
        }}
      >
        <div className="field">
          <label htmlFor={`${id}-c`}>Cliente o proyecto</label>
          <input id={`${id}-c`} value={clientName} maxLength={80} onChange={(e) => setClientName(e.target.value)} autoFocus onFocus={(e) => e.target.select()} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-m`}>Mes</label>
          <select id={`${id}-m`} value={period} onChange={(e) => setPeriod(e.target.value)}>
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <button type="submit" className="btn" disabled={pending}>
            {pending ? "Duplicando…" : "Crear copia"}
          </button>
          <button type="button" className="btn ghost" disabled={pending} onClick={() => setOpen(false)}>
            Cancelar
          </button>
        </div>
        {error && (
          <span className="small error-text" role="status">
            {error}
          </span>
        )}
      </form>
    );
  }
  return (
    <>
      <button type="button" className="btn ghost" disabled={pending} onClick={() => (monthly ? duplicate() : setOpen(true))}>
        {pending ? "Duplicando…" : monthly ? `Duplicar para ${monthName(nextPeriod(meta.period)).toLowerCase()}` : "Duplicar"}
      </button>
      {error && (
        <span className="small error-text" role="status">
          {error}
        </span>
      )}
    </>
  );
}

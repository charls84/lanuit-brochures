"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { nextPeriod, periodLabel } from "@/features/brochure/pages";
import { duplicateBrochure, type ExistingBrochures } from "./actions";
import { ExistingNotice } from "./existing-notice";
import type { BrochureMeta } from "./model";
import type { MonthOption } from "./months";

/**
 * Copia modelos, orden, diseño, fotos y textos en un borrador nuevo. Se elige el mes: otro mes para continuar,
 * o el mismo para tener otra opción y comparar.
 */
export function DuplicateButton({ meta, months, before }: { meta: BrochureMeta; months: MonthOption[]; /** Guarda lo pendiente: la copia debe salir con los últimos cambios. */ before?: () => Promise<string | null> }) {
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [clientName, setClientName] = useState(meta.clientName ?? "");
  const [period, setPeriod] = useState(meta.kind === "mensual" ? nextPeriod(meta.period) : meta.period);
  // Siempre se puede elegir el mismo mes o el siguiente, aunque sean de antes o de después de la lista.
  const extra = [meta.period, nextPeriod(meta.period)].filter((p) => !months.some((m) => m.value === p)).map((p) => ({ value: p, label: periodLabel(p).replace(",", "") }));
  const choices = [...months, ...extra].sort((a, b) => a.value.localeCompare(b.value));
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ExistingBrochures | null>(null);
  const monthly = meta.kind === "mensual";
  const sameMonth = period === meta.period && (monthly || clientName.trim().toLowerCase() === (meta.clientName ?? "").toLowerCase());

  function duplicate(force = false) {
    setError(null);
    start(async () => {
      const problem = await before?.();
      if (problem) return setError(problem);
      const result = await duplicateBrochure(meta.id, monthly ? { period } : { clientName, period }, force);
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
        <span className="small">Copia los modelos, el diseño, las fotos y los textos.</span>
        {!monthly && (
        <div className="field">
          <label htmlFor={`${id}-c`}>Cliente o proyecto</label>
          <input id={`${id}-c`} value={clientName} maxLength={80} onChange={(e) => setClientName(e.target.value)} autoFocus onFocus={(e) => e.target.select()} />
        </div>
        )}
        <div className="field">
          <label htmlFor={`${id}-m`}>Mes</label>
          <select id={`${id}-m`} value={period} onChange={(e) => setPeriod(e.target.value)}>
            {choices.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          {sameMonth && <span className="help">Es el mismo mes: queda como otra opción para comparar.</span>}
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
      <button type="button" className="btn ghost" disabled={pending} onClick={() => setOpen(true)}>
        Duplicar
      </button>
      {error && (
        <span className="small error-text" role="status">
          {error}
        </span>
      )}
    </>
  );
}

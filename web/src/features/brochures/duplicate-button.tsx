"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { nextPeriod } from "@/features/brochure/pages";
import { duplicateBrochure, type ExistingBrochures } from "./actions";
import { ExistingNotice } from "./existing-notice";
import type { BrochureMeta } from "./model";
import { MonthPicker } from "./month-picker";

/**
 * Copia modelos, orden, diseño, fotos y textos en un borrador nuevo. Se elige el mes: otro mes para continuar,
 * o el mismo para tener otra opción y comparar.
 */
export function DuplicateButton({ meta, before }: { meta: BrochureMeta; /** Guarda lo pendiente: la copia debe salir con los últimos cambios. */ before?: () => Promise<string | null> }) {
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [clientName, setClientName] = useState(meta.clientName ?? "");
  const [period, setPeriod] = useState(meta.kind === "mensual" && meta.period ? nextPeriod(meta.period) : meta.period);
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
        <MonthPicker value={period} suggested={meta.period} onChange={setPeriod} />
        {sameMonth && <span className="help">{meta.period ? "Es el mismo mes" : "Es para lo mismo"}: queda como otra opción para comparar.</span>}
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

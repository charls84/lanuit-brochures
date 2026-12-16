"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS } from "@/lib/db/validation";
import { createBrochure, type ExistingBrochures } from "./actions";
import { ExistingNotice } from "./existing-notice";
import type { MonthOption } from "./months";

type Category = (typeof CATEGORIES)[number];

/** Formulario para crear un borrador. `months` llega del servidor: este mes y los once siguientes. */
export function NewBrochureForm({ months, startOpen = false }: { months: MonthOption[]; /** Llegó desde "Nuevo brochure": el formulario ya está abierto. */ startOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [kind, setKind] = useState<"mensual" | "demanda">("mensual");
  const [category, setCategory] = useState<Category>("apliques");
  const [clientName, setClientName] = useState("");
  const [period, setPeriod] = useState(months[0]?.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ExistingBrochures | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <div className="row">
        <button type="button" className="btn" onClick={() => setOpen(true)}>
          Crear brochure
        </button>
      </div>
    );
  }

  /** Cambió algo del formulario: lo que se dijo antes ya no aplica. */
  function reset() {
    setError(null);
    setExisting(null);
  }

  function onCreate(force = false) {
    setError(null);
    start(async () => {
      const result = await createBrochure(kind === "mensual" ? { kind, category, period } : { kind, clientName, period }, force);
      if (result.ok) {
        setOpen(false);
        router.push(`/brochures/${result.id}`);
      } else if (result.existing) setExisting(result.existing);
      else setError(result.message);
    });
  }

  return (
    <form
      className="card form new-brochure"
      aria-labelledby="nb-title"
      onChange={reset}
      onSubmit={(e) => {
        e.preventDefault();
        onCreate();
      }}
    >
      <h2 id="nb-title">Crear brochure</h2>
      <fieldset className="field">
        <legend>Tipo de brochure</legend>
        <label className="chk">
          <input type="radio" name="nb-kind" checked={kind === "mensual"} onChange={() => setKind("mensual")} /> Mensual, por tipo de luminaria
        </label>
        <label className="chk">
          <input type="radio" name="nb-kind" checked={kind === "demanda"} onChange={() => setKind("demanda")} /> Para un cliente o proyecto
        </label>
      </fieldset>
      {kind === "mensual" ? (
        <div className="field">
          <label htmlFor="nb-cat">Tipo de luminaria</label>
          <select id="nb-cat" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="field">
          <label htmlFor="nb-client">Nombre del cliente o proyecto</label>
          <input id="nb-client" value={clientName} maxLength={80} autoFocus onChange={(e) => setClientName(e.target.value)} aria-describedby="nb-client-help" />
          <span className="help" id="nb-client-help">
            Aparece en la portada: &quot;Selección para {clientName.trim() || "…"}&quot;. Puedes elegir modelos de cualquier tipo.
          </span>
        </div>
      )}
      <div className="field">
        <label htmlFor="nb-month">Mes del brochure</label>
        <select id="nb-month" value={period} onChange={(e) => setPeriod(e.target.value)}>
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
      {existing && <ExistingNotice existing={existing} pending={pending} onForce={() => onCreate(true)} onCancel={() => setExisting(null)} />}
      <div className="row" hidden={existing !== null}>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Creando…" : "Crear y elegir modelos"}
        </button>
        <button type="button" className="btn ghost" disabled={pending} onClick={() => setOpen(false)}>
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

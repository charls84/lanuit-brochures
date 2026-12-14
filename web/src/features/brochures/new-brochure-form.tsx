"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS } from "@/lib/db/validation";
import { createBrochure } from "./actions";

type Category = (typeof CATEGORIES)[number];

/** Formulario para crear un borrador. `months` llega del servidor: este mes y los dos siguientes. */
export function NewBrochureForm({ months }: { months: { value: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"mensual" | "demanda">("mensual");
  const [category, setCategory] = useState<Category>("apliques");
  const [clientName, setClientName] = useState("");
  const [period, setPeriod] = useState(months[0]?.value ?? "");
  const [error, setError] = useState<string | null>(null);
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

  function onCreate() {
    start(async () => {
      const result = await createBrochure(kind === "mensual" ? { kind, category, period } : { kind, clientName, period });
      if (result.ok) router.push(`/brochures/${result.id}`);
      else setError(result.message);
    });
  }

  return (
    <section className="card form new-brochure" aria-labelledby="nb-title">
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
          <input id="nb-client" value={clientName} onChange={(e) => setClientName(e.target.value)} aria-describedby="nb-client-help" />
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
      <div className="row">
        <button type="button" className="btn" disabled={pending} onClick={onCreate}>
          {pending ? "Creando…" : "Crear borrador"}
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
    </section>
  );
}

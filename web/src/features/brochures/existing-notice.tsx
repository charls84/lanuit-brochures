"use client";

import Link from "next/link";
import type { ExistingBrochures } from "./actions";
import { OPTION_STATE, optionName } from "./model";

/** Ya hay brochures de ese mes: se pueden abrir, o crear otra opción para comparar. */
export function ExistingNotice({ existing, pending, onForce, onCancel }: { existing: ExistingBrochures; pending: boolean; onForce: () => void; onCancel: () => void }) {
  const { title, options } = existing;
  return (
    <div className="notice-box existing" role="status">
      <span>
        <strong>
          Ya tienes {options.length === 1 ? "uno" : options.length} de {title}.
        </strong>{" "}
        Abre {options.length === 1 ? "ese" : "el que quieras"}, o crea otra opción para comparar y publicar la mejor.
      </span>
      <ul className="option-list">
        {options.map((o, i) => (
          <li key={o.id}>
            <Link href={`/brochures/${o.id}`}>{optionName(o, i)}</Link>
            <span className="small">
              {OPTION_STATE[o.state]} · {o.models} {o.models === 1 ? "modelo" : "modelos"} · {o.edited}
            </span>
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" className="btn" disabled={pending} onClick={onForce}>
          {pending ? "Creando…" : "Crear otra opción"}
        </button>
        <button type="button" className="btn ghost" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

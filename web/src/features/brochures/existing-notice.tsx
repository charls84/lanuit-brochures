"use client";

import Link from "next/link";
import type { ExistingBrochure } from "./actions";

/** Ya hay un brochure igual: se ofrece abrirlo antes de crear otro. */
export function ExistingNotice({ existing, pending, onForce, onCancel }: { existing: ExistingBrochure; pending: boolean; onForce: () => void; onCancel: () => void }) {
  return (
    <div className="notice-box existing" role="status">
      <span>
        <strong>Ya existe {existing.title}.</strong> Se editó por última vez el {existing.edited}.
      </span>
      <div className="row">
        <Link href={`/brochures/${existing.id}`} className="btn">
          Abrir ese
        </Link>
        <button type="button" className="btn ghost" disabled={pending} onClick={onForce}>
          {pending ? "Creando…" : "Crear otro"}
        </button>
        <button type="button" className="btn ghost" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

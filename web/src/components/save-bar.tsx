import type { ReactNode } from "react";
import type { Found } from "@/lib/use-backup";

/** Barra fija arriba con el estado y el botón de guardar, siempre a la vista. */
export function SaveBar({ title, label, savingLabel = "Guardando…", unsaved, saving, disabled = false, status, onSave }: { title: ReactNode; label: string; savingLabel?: string; unsaved: boolean; saving: boolean; disabled?: boolean; status: { ok: boolean; message: string } | null; onSave: () => void }) {
  return (
    <div className="save-bar">
      <strong className="save-title">{title}</strong>
      <span className="save-state" role="status" aria-live="polite">
        {saving ? (
          savingLabel
        ) : status && !status.ok ? (
          <span className="error-text">{status.message}</span>
        ) : unsaved ? (
          <span className="chip warn">Cambios sin guardar</span>
        ) : status ? (
          <span className="ok-text">{status.message}</span>
        ) : null}
      </span>
      <button type="button" className="btn" disabled={saving || disabled} onClick={onSave}>
        {saving ? savingLabel : label}
      </button>
    </div>
  );
}

const when = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

/** Aviso al volver: quedaron cambios que no alcanzaron a guardarse. */
export function BackupNotice<T>({ found, onRecover, onDismiss }: { found: Found<T> | null; onRecover: (value: T) => void; onDismiss: () => void }) {
  if (!found) return null;
  return (
    <div className="notice-box backup-notice" role="status">
      <span>
        Quedaron cambios sin guardar ({when.format(found.at)}).{found.stale && " Después se guardó algo más: si los recuperas, revisa que todo esté bien."}
      </span>
      <span className="row">
        <button type="button" className="btn small-btn" onClick={() => onRecover(found.value)}>
          Recuperar
        </button>
        <button type="button" className="btn ghost small-btn" onClick={onDismiss}>
          Descartar
        </button>
      </span>
    </div>
  );
}

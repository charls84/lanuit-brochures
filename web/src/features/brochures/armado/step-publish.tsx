"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { VersionSummary } from "@/features/brochure/data";
import type { BrochureMeta, PageTab } from "../model";
import type { Check, StepKey } from "./checks";

const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeStyle: "short", timeZone: "America/Bogota" });
export const when = (d: Date) => dateFormat.format(new Date(d));

/**
 * Acción que pide confirmación en el mismo lugar antes de hacerse. Va siempre con `key`: si otra acción toma su lugar
 * (al retirar, aparece Borrar), su pregunta tiene que empezar cerrada.
 */
export function ConfirmAction({ label, question, yes, busyLabel, busy, danger = false, onConfirm }: { label: string; question: ReactNode; yes: string; busyLabel: string; busy: boolean; danger?: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn ghost" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="confirm-box">
      <span className="small">{question}</span>
      <div className="row">
        <button type="button" className={`btn${danger ? " danger" : ""}`} disabled={busy} onClick={onConfirm} autoFocus>
          {busy ? busyLabel : yes}
        </button>
        <button type="button" className="btn ghost" disabled={busy} onClick={() => setAsking(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

const MARK = { falta: { icon: "!", label: "Falta" }, aviso: { icon: "i", label: "Aviso" }, listo: { icon: "✓", label: "Listo" } } as const;

export function Review({ checks, onGo }: { checks: Check[]; onGo: (step: StepKey, tab?: PageTab) => void }) {
  const blocked = checks.filter((c) => c.level === "falta").length;
  const notes = checks.filter((c) => c.level === "aviso").length;
  return (
    <section className="card" aria-labelledby="b-revision">
      <h2 id="b-revision">{blocked ? "Falta algo para publicar" : notes ? "Se puede publicar, con avisos" : "Todo listo para publicar"}</h2>
      {!blocked && notes > 0 && <p className="help">Los avisos no impiden publicar. Corrige los que te importen.</p>}
      <ul className="checks">
        {checks.map((c) => (
          <li key={c.text} className={`check ${c.level}`}>
            <span className="check-mark" role="img" aria-label={MARK[c.level].label}>
              {MARK[c.level].icon}
            </span>
            <span>{c.text}</span>
            {c.fix &&
              ("href" in c.fix ? (
                <Link href={c.fix.href} className="text-btn">
                  {c.fix.label}
                </Link>
              ) : (
                <button type="button" className="text-btn" onClick={() => c.fix && "step" in c.fix && onGo(c.fix.step, c.fix.slot)}>
                  {c.fix.label}
                </button>
              ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Versions({ versions, meta, onPdf, pdfBusy }: { versions: VersionSummary[]; meta: BrochureMeta; onPdf: () => void; pdfBusy: boolean }) {
  if (versions.length === 0) return null;
  return (
    <section className="card" aria-labelledby="b-historial">
      <h2 id="b-historial">Versiones publicadas</h2>
      <ul className="versions">
        {versions.map((v, i) => {
          const live = i === 0 && !meta.retired;
          return (
            <li key={v.id}>
              <span>
                <strong>Versión {v.version}</strong> · {when(v.publishedAt)}
                {live && <span className="chip ok">En el link</span>}
              </span>
              {v.pdfUrl ? (
                <a href={v.pdfUrl} className="small" target="_blank" rel="noreferrer">
                  PDF
                </a>
              ) : live ? (
                <button type="button" className="text-btn" disabled={pdfBusy} onClick={onPdf}>
                  {pdfBusy ? "Generando…" : "Generar PDF"}
                </button>
              ) : (
                <span className="small muted">Sin PDF</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

"use client";

import { useId, useState } from "react";
import { MONTHS, currentPeriod, periodLabel } from "@/features/brochure/pages";

/**
 * Mes y año del brochure, en un calendario de meses. Es opcional: apagado, el brochure va sin fecha y el mes no sale
 * ni en la portada ni en el link.
 */
export function MonthPicker({ value, onChange, suggested }: { value: string | null; onChange: (period: string | null) => void; /** Mes que se propone al activarlo. */ suggested?: string | null }) {
  const id = useId();
  const [last, setLast] = useState(value ?? suggested ?? null);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number((value ?? suggested ?? "2026").slice(0, 4)));

  function show(period: string) {
    setLast(period);
    setYear(Number(period.slice(0, 4)));
    onChange(period);
  }

  return (
    <div className="field month-field">
      <label className="switch-row" htmlFor={`${id}-on`}>
        <span>
          <strong>Incluir mes y año</strong>
          <span className="help">{value ? "Sale en la portada y en el link." : "El brochure va sin fecha."}</span>
        </span>
        <input
          id={`${id}-on`}
          type="checkbox"
          role="switch"
          className="switch"
          checked={value !== null}
          onChange={(e) => {
            if (!e.target.checked) {
              setOpen(false);
              return onChange(null);
            }
            show(last ?? currentPeriod());
            setOpen(true);
          }}
        />
      </label>
      {value && (
        <div
          className="month-box"
          onKeyDown={(e) => {
            if (e.key === "Escape" && open) {
              e.stopPropagation();
              setOpen(false);
            }
          }}
        >
          <button type="button" className="month-value" aria-expanded={open} aria-controls={`${id}-cal`} onClick={() => setOpen((v) => !v)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6.5h16V20H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4" />
            </svg>
            {periodLabel(value).replace(",", "")}
          </button>
          {open && (
            <div id={`${id}-cal`} className="calendar" role="group" aria-label="Elige el mes y el año">
              <div className="calendar-year">
                <button type="button" className="icon-btn" onClick={() => setYear((y) => y - 1)} aria-label={`Año ${year - 1}`}>
                  ‹
                </button>
                <strong aria-live="polite">{year}</strong>
                <button type="button" className="icon-btn" onClick={() => setYear((y) => y + 1)} aria-label={`Año ${year + 1}`}>
                  ›
                </button>
              </div>
              <div className="calendar-months">
                {MONTHS.map((name, i) => {
                  const period = `${year}-${String(i + 1).padStart(2, "0")}-01`;
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={value === period}
                      aria-label={`${name} de ${year}`}
                      onClick={() => {
                        show(period);
                        setOpen(false);
                      }}
                    >
                      {name.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

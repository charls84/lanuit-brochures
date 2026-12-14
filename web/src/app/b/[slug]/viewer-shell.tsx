"use client";

import { useState, type ReactNode } from "react";

type Mode = "lectura" | "pagina";

/**
 * Marco del link para clientes. En celular ofrece dos formas de ver el brochure:
 * "Lectura" (foto grande y texto a tamaño normal) y "Página" (la página A4 completa, como el PDF).
 * En computador siempre se ve la página completa y el selector no aparece.
 */
export function ViewerShell({ title, pdfHref, pages, children }: { title: string; pdfHref: string; pages: number; children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("lectura");

  return (
    <div className={`viewer${mode === "lectura" ? " is-reading" : ""}`}>
      <header className="viewer-bar">
        <span className="viewer-mark">LA NUIT</span>
        <span className="viewer-title">{title}</span>
        <div className="viewer-mode" role="group" aria-label="Forma de ver el brochure">
          <button type="button" aria-pressed={mode === "lectura"} onClick={() => setMode("lectura")}>
            Lectura
          </button>
          <button type="button" aria-pressed={mode === "pagina"} onClick={() => setMode("pagina")}>
            Página
          </button>
        </div>
        <a className="viewer-download" href={pdfHref}>
          Descargar PDF
        </a>
      </header>
      <main className="viewer-scroll" aria-label={`Brochure de ${pages} páginas`}>
        {children}
      </main>
    </div>
  );
}

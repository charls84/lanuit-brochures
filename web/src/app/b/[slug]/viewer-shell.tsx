"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LaNuitLogo } from "@/components/la-nuit-logo";
import { contactHref, inquiry } from "@/features/brochure/contact";
import { periodLabel } from "@/features/brochure/pages";
import { textsOf } from "@/features/brochure/texts";
import type { BrochureData } from "@/features/brochure/types";
import { Icon } from "@/features/kiosco/reader-icons";

// El lector se descarga solo si el cliente pulsa Hojear.
const Reader = dynamic(() => import("@/features/kiosco/reader").then((m) => m.Reader), { ssr: false });

type Mode = "lectura" | "pagina";

/**
 * Marco del link para clientes. En celular ofrece dos formas de ver el brochure:
 * "Lectura" (foto grande y texto a tamaño normal) y "Página" (la página A4 completa, como el PDF).
 * En computador siempre se ve la página completa y el selector no aparece.
 */
export function ViewerShell({ title, pdfHref, pages, brochure, children }: { title: string; pdfHref: string; pages: number; brochure: BrochureData; children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("lectura");
  const [current, setCurrent] = useState(1);
  const [reading, setReading] = useState(false);
  const texts = textsOf(brochure);
  const whatsapp = contactHref("whatsapp", texts.whatsapp, inquiry(texts, []));
  const scroller = useRef<HTMLElement>(null);

  // Página a la vista: la que ocupa más pantalla.
  useEffect(() => {
    const els = Array.from(scroller.current?.querySelectorAll<HTMLElement>(".pg") ?? []);
    if (els.length === 0) return;
    const visible = new Map<Element, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target, e.isIntersecting ? e.intersectionRect.height : 0);
        let best = -1;
        let bestHeight = 0;
        els.forEach((el, i) => {
          const h = visible.get(el) ?? 0;
          if (h > bestHeight) {
            bestHeight = h;
            best = i;
          }
        });
        if (best >= 0) setCurrent(best + 1);
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [mode]);

  return (
    <div className={`viewer${mode === "lectura" ? " is-reading" : ""}`}>
      <header className="viewer-bar">
        <LaNuitLogo variant="oscuro" tagline={false} className="viewer-mark" />
        <h1 className="viewer-title">{title}</h1>
        <span className="viewer-count" aria-label={`Página ${current} de ${pages}`}>
          {current} / {pages}
        </span>
        <div className="viewer-mode" role="group" aria-label="Forma de ver el brochure">
          <button type="button" aria-pressed={mode === "lectura"} onClick={() => setMode("lectura")}>
            Lectura
          </button>
          <button type="button" aria-pressed={mode === "pagina"} onClick={() => setMode("pagina")}>
            Página
          </button>
        </div>
        <div className="viewer-tools">
          <button type="button" className="viewer-tool" onClick={() => setReading(true)}>
            <Icon name="book" /> Hojear
          </button>
          {whatsapp && (
            <a className="viewer-tool" href={whatsapp} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" /> WhatsApp
            </a>
          )}
        </div>
        <a className="viewer-download" href={pdfHref}>
          <span className="wide">Descargar </span>PDF
        </a>
      </header>
      <main className="viewer-scroll" ref={scroller} aria-label={`Brochure de ${pages} páginas`}>
        {children}
      </main>
      {reading && (
        <Reader
          item={{ id: brochure.id, slug: brochure.slug, title: texts.coverTitle, periodLabel: periodLabel(brochure.period), status: "publicado", data: brochure }}
          startPage={current - 1}
          editLink={false}
          onClose={() => setReading(false)}
        />
      )}
    </div>
  );
}

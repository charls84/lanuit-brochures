"use client";

import { useEffect, useRef } from "react";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import type { Page } from "@/features/brochure/pages";
import type { BrochureData } from "@/features/brochure/types";

/** Qué página se está cambiando: una página fija o la de un modelo. `n` cambia en cada pedido, para volver a saltar a la misma. */
export type Focus = { target: "cover" | "back" | "intro" | "index" | "quote" | `modelo:${string}`; n: number };

export function pageIndex(pages: Page[], target: Focus["target"] | undefined): number {
  if (!target) return -1;
  if (target.startsWith("modelo:")) return pages.findIndex((p) => (p.type === "featured" || p.type === "model") && p.model.fichaId === target.slice(7));
  return pages.findIndex((p) => p.type === target);
}

function pageLabel(p: Page): string {
  switch (p.type) {
    case "cover":
      return "Portada";
    case "intro":
      return `${p.number} · Introducción`;
    case "index":
      return `${p.number} · Índice`;
    case "featured":
      return `${p.number} · ${p.model.name}, foto`;
    case "model":
      return `${p.number} · ${p.model.name}`;
    case "quote":
      return `${p.number} · Cita`;
    case "back":
      return "Contraportada";
  }
}

/** Todas las páginas en pequeño. Salta sola a la página que se está cambiando y la marca. */
export function Preview({ brochure, pages, focus, onOpen }: { brochure: BrochureData; pages: Page[]; focus: Focus | null; onOpen: (index: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const active = pageIndex(pages, focus?.target);
  const request = focus?.n;

  useEffect(() => {
    const el = active >= 0 ? box.current?.querySelector<HTMLElement>(`[data-page="${active}"]`) : null;
    if (!el || !box.current) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = box.current.scrollTop + el.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 12;
    box.current.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  }, [active, request]);

  return (
    <div className="preview-pages" ref={box}>
      <BrochureFrame b={brochure}>
        {pages.map((p, i) => (
          <div
            key={i}
            data-page={i}
            className={`preview-page${i === active ? " active" : ""}`}
            onClick={(e) => {
              e.preventDefault(); // las filas del índice son enlaces
              onOpen(i);
            }}
          >
            <PageView page={p} b={brochure} mode="screen" anchorPrefix="vp-" />
            <span className="preview-label">{pageLabel(p)}</span>
          </div>
        ))}
      </BrochureFrame>
    </div>
  );
}

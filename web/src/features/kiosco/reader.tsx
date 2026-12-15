"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { buildPages } from "@/features/brochure/pages";
import { isLive, type KioskItem } from "./types";
import "./kiosco.css";

/** Par de páginas abiertas: [izquierda, derecha]. La portada va sola a la derecha, como una revista cerrada. */
type Spread = [number | null, number | null];
type Turn = { dir: "next" | "prev"; to: number };

function spreadsFor(count: number, single: boolean): Spread[] {
  if (single) return Array.from({ length: count }, (_, i): Spread => [null, i]);
  const spreads: Spread[] = [[null, 0]];
  for (let i = 1; i < count; i += 2) spreads.push([i, i + 1 < count ? i + 1 : null]);
  return spreads;
}

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const update = () => setMatch(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [query]);
  return match;
}

/** Hojear un brochure de a dos páginas (una en el celular), con giro de página. */
type Props = {
  item: Pick<KioskItem, "id" | "slug" | "title" | "periodLabel" | "status" | "data">;
  /** Página (posición, desde 0) en la que abre. */
  startPage?: number;
  editLink?: boolean;
  onClose: () => void;
};

export function Reader({ item, startPage = 0, editLink = true, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const b = item.data;
  const pages = useMemo(() => buildPages(b), [b]);
  const single = useMedia("(max-width: 760px)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const spreads = useMemo(() => spreadsFor(pages.length, single), [pages.length, single]);

  // Se guarda la página, no el par: así al girar el celular se sigue en la misma página.
  const [page, setPage] = useState(startPage);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [copied, setCopied] = useState(false);
  const touchX = useRef<number | null>(null);

  const idx = Math.max(0, spreads.findIndex((s) => s.includes(page)));
  const current = spreads[idx];
  const firstOf = (s: Spread) => (s[0] ?? s[1]) as number;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const go = useCallback(
    (to: number) => {
      if (turn || to < 0 || to >= spreads.length || to === idx) return;
      if (reduced || Math.abs(to - idx) > 1) {
        setPage(firstOf(spreads[to]));
        return;
      }
      setTurn({ dir: to > idx ? "next" : "prev", to });
    },
    [turn, spreads, idx, reduced],
  );

  function endTurn() {
    if (!turn) return;
    setPage(firstOf(spreads[turn.to]));
    setTurn(null);
  }

  function onSpreadClick(e: React.MouseEvent<HTMLDivElement>) {
    const link = (e.target as Element).closest("a");
    if (link) {
      // Las filas del índice llevan a su página dentro del lector.
      const n = link.getAttribute("href")?.match(/p-(\d+)$/)?.[1];
      if (n) {
        e.preventDefault();
        const target = pages.findIndex((p) => "number" in p && p.number === Number(n));
        if (target >= 0) setPage(target);
      }
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    go(e.clientX > box.left + box.width / 2 ? idx + 1 : idx - 1);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") go(idx + 1);
    if (e.key === "ArrowLeft") go(idx - 1);
    if (e.key === "Home") go(0);
    if (e.key === "End") go(spreads.length - 1);
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/b/${item.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const face = (i: number | null, key: string): ReactNode =>
    i === null ? null : (
      <BrochureFrame b={b}>
        <PageView page={pages[i]} b={b} mode="screen" anchorPrefix={`${key}-`} />
      </BrochureFrame>
    );

  // Qué se ve debajo de la hoja que gira, y qué lleva la hoja por cada cara.
  const target = turn ? spreads[turn.to] : null;
  let under: Spread = current;
  let leaf: { side: "left" | "right"; anim: string; front: number | null; back: number | null } | null = null;
  if (turn && target) {
    if (single) {
      under = turn.dir === "next" ? target : current;
      leaf = turn.dir === "next" ? { side: "right", anim: "out-right", front: current[1], back: null } : { side: "right", anim: "in-right", front: target[1], back: null };
    } else if (turn.dir === "next") {
      under = [current[0], target[1]];
      leaf = { side: "right", anim: "out-right", front: current[1], back: target[0] };
    } else {
      under = [target[0], current[1]];
      leaf = { side: "left", anim: "out-left", front: current[0], back: target[1] };
    }
  }

  // Páginas vecinas cargadas de antemano (invisibles) para que el giro no muestre la foto a medias.
  const neighbors = [spreads[idx - 1], spreads[idx + 1]].flatMap((s) => (s ? s.filter((n): n is number => n !== null) : []));

  const shown = current.filter((n): n is number => n !== null);
  const counter = shown.length === 2 ? `Páginas ${shown[0] + 1} y ${shown[1] + 1} de ${pages.length}` : `Página ${shown[0] + 1} de ${pages.length}`;

  return (
    <dialog ref={dialog} className={`reader${single ? " single" : ""}`} aria-label={`Hojear ${item.title}`} onClose={onClose} onKeyDown={onKey}>
      <header className="reader-bar">
        <div className="reader-title">
          <strong>{item.title}</strong>
          <span>{item.periodLabel}</span>
        </div>
        <div className="reader-actions">
          {editLink && (
            <Link href={`/brochures/${item.id}`} className="kz-btn ghost">
              Editar
            </Link>
          )}
          {isLive(item.status) && (
            <button type="button" className="kz-btn ghost" onClick={copyLink}>
              {copied ? "Link copiado" : "Copiar link"}
            </button>
          )}
          <button type="button" className="kz-btn" onClick={() => dialog.current?.close()} autoFocus>
            Cerrar
          </button>
        </div>
      </header>

      <div className="reader-stage">
        <button type="button" className="reader-arrow prev" onClick={() => go(idx - 1)} disabled={idx === 0 || !!turn} aria-label="Página anterior">
          ‹
        </button>
        <div
          className="spread"
          onClick={onSpreadClick}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse") touchX.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (touchX.current === null) return;
            const dx = e.clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 40) go(dx < 0 ? idx + 1 : idx - 1);
          }}
        >
          <div className="slot left">{face(under[0], "l")}</div>
          <div className="slot right">{face(under[1], "r")}</div>
          {leaf && (
            <div className={`leaf ${leaf.side} ${leaf.anim}`} onAnimationEnd={endTurn}>
              <div className={`face front ${leaf.side}`}>{face(leaf.front, "f")}</div>
              <div className={`face back ${leaf.side === "right" ? "left" : "right"}`}>{face(leaf.back, "b")}</div>
            </div>
          )}
          <div className="prefetch" aria-hidden>
            {neighbors.map((n) => (
              <div key={n} className="slot">
                {face(n, `n${n}`)}
              </div>
            ))}
          </div>
        </div>
        <button type="button" className="reader-arrow next" onClick={() => go(idx + 1)} disabled={idx === spreads.length - 1 || !!turn} aria-label="Página siguiente">
          ›
        </button>
      </div>

      <p className="reader-count" aria-live="polite">
        {counter}
      </p>
    </dialog>
  );
}

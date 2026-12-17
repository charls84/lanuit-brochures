"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { contactHref, inquiry } from "@/features/brochure/contact";
import { trackOf } from "@/features/brochure/music";
import { buildPages, pageLabel } from "@/features/brochure/pages";
import { textsOf } from "@/features/brochure/texts";
import { Icon } from "./reader-icons";
import { ReaderSound, savedSound, saveSound, type SoundSettings } from "./sound";
import { SoundPanel } from "./sound-panel";
import { isLive, type KioskItem } from "./types";
import "./kiosco.css";

/** Par de páginas abiertas: [izquierda, derecha]. La portada va sola a la derecha, como una revista cerrada. */
type Spread = [number | null, number | null];
type Turn = { dir: "next" | "prev"; to: number };

const MAX_ZOOM = 4;
const ZOOM_STEPS = [1, 1.25, 1.5, 2, 2.5, 3, MAX_ZOOM];
/** Aumento de la lupa. Su tamaño lo da la hoja de estilos. */
const LENS_POWER = 2.4;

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

type Props = {
  item: Pick<KioskItem, "id" | "slug" | "title" | "periodLabel" | "status" | "data">;
  /** Página (posición, desde 0) en la que abre. */
  startPage?: number;
  editLink?: boolean;
  onClose: () => void;
};

/**
 * Hojear un brochure como una revista: una o dos páginas, giro de página, zoom, lupa, lista de páginas,
 * pantalla completa y contacto directo. Lo usan el equipo y los clientes.
 */
export function Reader({ item, startPage = 0, editLink = true, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const lensBox = useRef<HTMLDivElement>(null);
  const lensCopy = useRef<HTMLDivElement>(null);

  const b = item.data;
  const pages = useMemo(() => buildPages(b), [b]);
  const texts = textsOf(b);
  const narrow = useMedia("(max-width: 760px)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [onePage, setOnePage] = useState(false);
  const single = narrow || onePage;
  const spreads = useMemo(() => spreadsFor(pages.length, single), [pages.length, single]);

  // Se guarda la página, no el par: así al cambiar de vista o girar el celular se sigue en la misma página.
  const [page, setPage] = useState(startPage);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [zoom, setZoom] = useState(1);
  const [lens, setLens] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [copied, setCopied] = useState(false);
  const zoomed = zoom > 1.01;

  // ---- Sonido: la música del brochure y el paso de la página, con su panel. Se recuerda lo que ajustó la persona.
  const track = trackOf(b.music);
  const sound = useRef<ReaderSound | null>(null);
  const [audio, setAudio] = useState(savedSound);
  const [soundOpen, setSoundOpen] = useState(false);
  const [soundFailed, setSoundFailed] = useState(false);
  useEffect(() => {
    const s = new ReaderSound(track, savedSound(), setSoundFailed);
    sound.current = s;
    return () => {
      s.close();
      sound.current = null;
    };
  }, [track]);
  const changeSound = (change: Partial<SoundSettings>) => {
    const next = { ...audio, ...change };
    setAudio(next);
    saveSound(next);
    sound.current?.update(next);
  };
  const silent = audio.volume === 0 || (!(track && audio.music) && !audio.effects);

  const idx = Math.max(0, spreads.findIndex((s) => s.includes(page)));
  const current = spreads[idx];
  const firstOf = (s: Spread) => (s[0] ?? s[1]) as number;

  useEffect(() => {
    dialog.current?.showModal();
    const onFull = () => setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onFull);
    return () => document.removeEventListener("fullscreenchange", onFull);
  }, []);

  // ---- Pasar páginas
  const go = useCallback(
    (to: number) => {
      if (turn || to < 0 || to >= spreads.length || to === idx) return;
      stage.current?.scrollTo({ top: 0 });
      const animated = !reduced && Math.abs(to - idx) === 1;
      sound.current?.pageTurn(animated ? 0.75 : 0.45);
      if (!animated) {
        setPage(firstOf(spreads[to]));
        return;
      }
      setTurn({ dir: to > idx ? "next" : "prev", to });
    },
    [turn, spreads, idx, reduced],
  );
  const jump = (target: number) => {
    if (target !== page) sound.current?.pageTurn(0.45);
    setTurn(null);
    setPage(target);
    setListOpen(false);
  };
  function endTurn() {
    if (!turn) return;
    setPage(firstOf(spreads[turn.to]));
    setTurn(null);
  }

  // ---- Zoom: las páginas se vuelven a dibujar más grandes (no se estira una imagen), y el punto mirado queda en su sitio.
  const anchor = useRef<{ fx: number; fy: number; x: number; y: number } | null>(null);
  const zoomTo = useCallback((next: number | ((z: number) => number), at?: { x: number; y: number }) => {
    const box = sheet.current?.getBoundingClientRect();
    const view = stage.current?.getBoundingClientRect();
    if (box && view) {
      const x = at?.x ?? view.left + view.width / 2;
      const y = at?.y ?? view.top + view.height / 2;
      anchor.current = { fx: (x - box.left) / box.width, fy: (y - box.top) / box.height, x, y };
    }
    setZoom((z) => Math.min(MAX_ZOOM, Math.max(1, typeof next === "function" ? next(z) : next)));
  }, []);
  useLayoutEffect(() => {
    const a = anchor.current;
    const box = sheet.current?.getBoundingClientRect();
    if (!a || !box || !stage.current) return;
    anchor.current = null;
    stage.current.scrollLeft += box.left + a.fx * box.width - a.x;
    stage.current.scrollTop += box.top + a.fy * box.height - a.y;
  }, [zoom]);
  const zoomIn = () => zoomTo((z) => ZOOM_STEPS.find((s) => s > z + 0.01) ?? MAX_ZOOM);
  const zoomOut = () => zoomTo((z) => [...ZOOM_STEPS].reverse().find((s) => s < z - 0.01) ?? 1);

  const zoomNow = useRef(zoom);
  useEffect(() => {
    zoomNow.current = zoom;
  }, [zoom]);

  // Ctrl + rueda y pellizco con dos dedos: necesitan frenar el zoom del navegador, y eso React no lo permite desde sus eventos.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let pinch: { distance: number; zoom: number } | null = null;
    const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomTo((z) => z * Math.exp(-e.deltaY * 0.01), { x: e.clientX, y: e.clientY });
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      pinch = { distance: spread(e.touches), zoom: zoomNow.current };
    };
    const onMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const center = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
      zoomTo((pinch.zoom * spread(e.touches)) / pinch.distance, center);
    };
    const onEnd = () => (pinch = null);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  }, [zoomTo]);

  // ---- Lupa: un círculo con la misma página dibujada más grande, que sigue al puntero.
  function moveLens(e: React.PointerEvent) {
    const box = sheet.current?.getBoundingClientRect();
    if (!box || !lensBox.current || !lensCopy.current) return;
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const inside = x >= 0 && y >= 0 && x <= box.width && y <= box.height;
    lensBox.current.style.opacity = inside ? "1" : "0";
    // Con el dedo, la lupa va más arriba para que no la tape.
    const radius = lensBox.current.clientWidth / 2;
    const lift = e.pointerType === "mouse" ? 0 : radius + 24;
    lensBox.current.style.transform = `translate(${x - radius}px, ${y - radius - lift}px)`;
    lensCopy.current.style.transform = `translate(${radius - x * LENS_POWER}px, ${radius - y * LENS_POWER}px)`;
  }

  // ---- Puntero: deslizar para pasar página; con zoom, arrastrar para moverse.
  const press = useRef<{ x: number; y: number; left: number; top: number; mouse: boolean; moved: boolean } | null>(null);
  const dragged = useRef(false);
  function onPointerDown(e: React.PointerEvent) {
    dragged.current = false;
    if (e.button !== 0 || !stage.current) return;
    press.current = { x: e.clientX, y: e.clientY, left: stage.current.scrollLeft, top: stage.current.scrollTop, mouse: e.pointerType === "mouse", moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (lens) return moveLens(e);
    const p = press.current;
    if (!p || !p.mouse || !zoomed || !stage.current) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4) p.moved = true;
    stage.current.scrollLeft = p.left - (e.clientX - p.x);
    stage.current.scrollTop = p.top - (e.clientY - p.y);
  }
  function onPointerUp(e: React.PointerEvent) {
    const p = press.current;
    press.current = null;
    if (!p) return;
    dragged.current = p.moved;
    const dx = e.clientX - p.x;
    if (!p.mouse && !zoomed && !lens && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - p.y)) go(dx < 0 ? idx + 1 : idx - 1);
  }

  function onSheetClick(e: React.MouseEvent<HTMLDivElement>) {
    if (dragged.current) return e.preventDefault();
    const link = (e.target as Element).closest("a");
    if (link) {
      // Las filas del índice llevan a su página dentro del lector; los demás enlaces abren WhatsApp, el sitio o Instagram.
      const n = link.getAttribute("href")?.match(/^#.*p-(\d+)$/)?.[1];
      if (n) {
        e.preventDefault();
        const target = pages.findIndex((p) => "number" in p && p.number === Number(n));
        if (target >= 0) jump(target);
      }
      return;
    }
    if (zoomed || lens) return;
    // Un clic cerca del borde pasa la página; en el centro, doble clic acerca.
    const box = e.currentTarget.getBoundingClientRect();
    const at = (e.clientX - box.left) / box.width;
    const from = single || current[0] !== null ? 0 : 0.5; // la portada ocupa solo la mitad derecha
    if (at > 0.82) go(idx + 1);
    else if (at < from + 0.18 && at >= from) go(idx - 1);
  }
  function onDoubleClick(e: React.MouseEvent) {
    if (lens || (e.target as Element).closest("a")) return;
    zoomTo((z) => (z > 1.01 ? 1 : 2), { x: e.clientX, y: e.clientY });
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // En el panel de sonido las flechas mueven el volumen y la pista, no las páginas.
    if ((e.target as Element).matches("input")) return;
    const act: Record<string, () => void> = {
      ArrowRight: () => go(idx + 1),
      ArrowLeft: () => go(idx - 1),
      PageDown: () => go(idx + 1),
      PageUp: () => go(idx - 1),
      Home: () => go(0),
      End: () => go(spreads.length - 1),
      "+": zoomIn,
      "=": zoomIn,
      "-": zoomOut,
      "0": () => zoomTo(1),
      l: () => setLens((v) => !v),
      m: () => track && changeSound({ music: !audio.music }),
    };
    const run = act[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (run) {
      e.preventDefault();
      run();
    }
  }
  function onAnyPress(e: React.PointerEvent) {
    sound.current?.wake();
    if (soundOpen && !(e.target as Element).closest(".sound-box")) setSoundOpen(false);
  }
  /** Escape cierra primero lo último que se abrió. */
  function onCancel(e: React.SyntheticEvent) {
    if (!soundOpen && !lens && !listOpen && !zoomed) return;
    e.preventDefault();
    if (soundOpen) setSoundOpen(false);
    else if (lens) setLens(false);
    else if (listOpen) setListOpen(false);
    else zoomTo(1);
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/b/${item.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  const canFull = typeof document !== "undefined" && document.fullscreenEnabled;
  const toggleFull = () => void (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => {});

  const face = (i: number | null, key: string, mode: "screen" | "print" = "screen"): ReactNode =>
    i === null ? null : (
      <BrochureFrame b={b}>
        <PageView page={pages[i]} b={b} mode={mode} anchorPrefix={`${key}-`} />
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
  // Al acercar se usan las fotos de mayor tamaño.
  const detail = zoom > 1.4 ? "print" : "screen";

  const shown = current.filter((n): n is number => n !== null);
  const counter = shown.length === 2 ? `${shown[0] + 1}–${shown[1] + 1} de ${pages.length}` : `${shown[0] + 1} de ${pages.length}`;
  const models = [...new Set(shown.flatMap((n) => {
    const p = pages[n];
    return p.type === "model" || p.type === "featured" ? [p.model.variant ? `${p.model.name} ${p.model.variant}` : p.model.name] : [];
  }))];
  const whatsapp = contactHref("whatsapp", texts.whatsapp, inquiry(texts, models));
  const web = contactHref("web", texts.web);
  const atStart = idx === 0;
  const atEnd = idx === spreads.length - 1;

  return (
    <dialog ref={dialog} className={`reader${single ? " single" : ""}`} aria-label={`Hojear ${item.title}`} onClose={onClose} onCancel={onCancel} onKeyDown={onKey} onPointerDownCapture={onAnyPress} onKeyDownCapture={() => sound.current?.wake()}>
      <div className="reader-in" ref={root}>
        <header className="reader-bar">
          <div className="reader-title">
            <strong>{item.title}</strong>
            {item.periodLabel && <span>{item.periodLabel}</span>}
          </div>
          <div className="reader-actions">
            {web && (
              <a className="kz-btn ghost extra" href={web} target="_blank" rel="noopener noreferrer">
                <Icon name="web" /> Sitio web
              </a>
            )}
            {isLive(item.status) && (
              <>
                <a className="kz-btn ghost extra" href={`/api/brochures/${item.slug}/pdf`} target="_blank" rel="noopener">
                  <Icon name="pdf" /> PDF
                </a>
                <button type="button" className="kz-btn ghost extra" onClick={copyLink}>
                  <Icon name="link" /> {copied ? "Link copiado" : "Copiar link"}
                </button>
              </>
            )}
            {editLink && (
              <Link href={`/brochures/${item.id}`} className="kz-btn ghost extra">
                Editar
              </Link>
            )}
            {whatsapp && (
              <a className="kz-btn whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer" title={models.length ? `Preguntar por ${models.join(" y ")}` : "Escribir a La Nuit"}>
                <Icon name="whatsapp" /> <span className="wa-label">{narrow ? "Preguntar" : models.length === 1 ? `Preguntar por ${models[0]}` : "Preguntar por WhatsApp"}</span>
              </a>
            )}
            <button type="button" className="kz-btn" onClick={() => dialog.current?.close()} autoFocus>
              Cerrar
            </button>
          </div>
        </header>

        <div className="reader-body">
          <div
            ref={stage}
            className={`reader-stage${zoomed ? " zoomed" : ""}${lens ? " with-lens" : ""}`}
            style={{ "--zoom": zoom } as React.CSSProperties}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (press.current = null)}
            onPointerLeave={() => {
              press.current = null;
              if (lensBox.current) lensBox.current.style.opacity = "0";
            }}
          >
            <div className="spread" ref={sheet} onClick={onSheetClick} onDoubleClick={onDoubleClick} onDragStart={(e) => e.preventDefault()}>
              <div className="slot left">{face(under[0], "l", detail)}</div>
              <div className="slot right">{face(under[1], "r", detail)}</div>
              {leaf && (
                <div className={`leaf ${leaf.side} ${leaf.anim}`} onAnimationEnd={(e) => e.target === e.currentTarget && endTurn()}>
                  <div className={`face front ${leaf.side}`}>{face(leaf.front, "f")}</div>
                  <div className={`face back ${leaf.side === "right" ? "left" : "right"}`}>{face(leaf.back, "b")}</div>
                </div>
              )}
              {lens && !turn && (
                <div className="lens" ref={lensBox} aria-hidden>
                  <div className="lens-copy" ref={lensCopy} style={{ "--power": LENS_POWER } as React.CSSProperties}>
                    <div className="slot left">{face(current[0], "ll", "print")}</div>
                    <div className="slot right">{face(current[1], "lr", "print")}</div>
                  </div>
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
          </div>
          <button type="button" className="reader-arrow prev" onClick={() => go(idx - 1)} disabled={atStart || !!turn} aria-label="Página anterior" title="Anterior (←)">
            <Icon name="prev" />
          </button>
          <button type="button" className="reader-arrow next" onClick={() => go(idx + 1)} disabled={atEnd || !!turn} aria-label="Página siguiente" title="Siguiente (→)">
            <Icon name="next" />
          </button>

          {listOpen && (
            <div className="reader-list" role="region" aria-label="Todas las páginas">
              {pages.map((p, i) => (
                <div key={i} className={`reader-thumb${shown.includes(i) ? " on" : ""}`}>
                  <div inert>{face(i, `t${i}`)}</div>
                  <span>{pageLabel(p)}</span>
                  <button type="button" aria-label={`Ir a ${pageLabel(p)}`} aria-current={shown.includes(i) ? "page" : undefined} onClick={() => jump(i)} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="reader-tools" role="toolbar" aria-label="Herramientas para hojear">
          <div className="tool-group">
            <Tool icon="first" label="Primera página" onClick={() => go(0)} disabled={atStart} className="wide-tool" />
            <Tool icon="prev" label="Página anterior" onClick={() => go(idx - 1)} disabled={atStart} />
            <span className="reader-count" aria-live="polite">
              <span className="sr-only">Página </span>
              {counter}
            </span>
            <Tool icon="next" label="Página siguiente" onClick={() => go(idx + 1)} disabled={atEnd} />
            <Tool icon="last" label="Última página" onClick={() => go(spreads.length - 1)} disabled={atEnd} className="wide-tool" />
          </div>
          {/* En el celular no caben todos: con zoom, el botón de alejar ocupa este lugar. */}
          {!(narrow && zoomed) && (
            <div className="tool-group">
              <Tool icon="list" label="Ver todas las páginas" text="Páginas" pressed={listOpen} onClick={() => setListOpen((v) => !v)} />
            </div>
          )}
          {!narrow && (
            <div className="tool-group" role="group" aria-label="Páginas a la vez">
              <Tool icon="one" label="Una página" text="Una" pressed={onePage} onClick={() => setOnePage(true)} />
              <Tool icon="two" label="Dos páginas" text="Dos" pressed={!onePage} onClick={() => setOnePage(false)} />
            </div>
          )}
          <div className="tool-group" role="group" aria-label="Zoom">
            <Tool icon="minus" label="Alejar" onClick={zoomOut} disabled={!zoomed} className="zoom-out" />
            <button type="button" className="zoom-value" onClick={() => zoomTo(1)} disabled={!zoomed} title="Ajustar a la pantalla (0)" aria-label={`Zoom ${Math.round(zoom * 100)} %. Ajustar a la pantalla`}>
              {Math.round(zoom * 100)} %
            </button>
            <Tool icon="plus" label="Acercar" onClick={zoomIn} disabled={zoom >= MAX_ZOOM} />
          </div>
          <div className="tool-group">
            <Tool icon="lens" label="Lupa (L)" text="Lupa" pressed={lens} onClick={() => setLens((v) => !v)} />
            {canFull && <Tool icon={full ? "shrink" : "full"} label={full ? "Salir de pantalla completa" : "Pantalla completa"} pressed={full} onClick={toggleFull} className="wide-tool" />}
          </div>
          <div className="tool-group sound-box">
            <Tool icon={silent ? "soundOff" : track && audio.music ? "music" : "sound"} label={track ? "Música y sonido" : "Sonido"} text={track ? "Música" : "Sonido"} expanded={soundOpen} onClick={() => setSoundOpen((v) => !v)} />
            {soundOpen && <SoundPanel settings={audio} track={track} failed={soundFailed} onChange={changeSound} />}
          </div>
        </div>
      </div>
    </dialog>
  );
}

function Tool({ icon, label, text, pressed, expanded, disabled, onClick, className = "" }: { icon: Parameters<typeof Icon>[0]["name"]; label: string; /** Palabra visible junto al ícono, si hay espacio. */ text?: string; pressed?: boolean; /** Para los botones que abren un panel. */ expanded?: boolean; disabled?: boolean; onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`tool ${className}`} aria-label={label} title={label} aria-pressed={pressed} aria-expanded={expanded} disabled={disabled} onClick={onClick}>
      <Icon name={icon} />
      {text && <span>{text}</span>}
    </button>
  );
}

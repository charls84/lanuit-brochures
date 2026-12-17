"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { buildPages } from "@/features/brochure/pages";
import { Reader } from "./reader";
import { isLive, type FichasSummary, type KioskItem } from "./types";
import "./kiosco.css";

const RIBBON: Record<KioskItem["status"], { label: string; tone: string }> = {
  publicado: { label: "Publicado", tone: "ok" },
  cambios: { label: "Cambios sin publicar", tone: "warn" },
  borrador: { label: "Borrador", tone: "" },
  retirado: { label: "Retirado", tone: "" },
};

function Cover({ item, prefix }: { item: KioskItem; prefix: string }) {
  const [first] = buildPages(item.data);
  return (
    <BrochureFrame b={item.data}>
      <PageView page={first} b={item.data} mode="screen" anchorPrefix={prefix} />
    </BrochureFrame>
  );
}

/** Portada grande del brochure más reciente; se inclina un poco siguiendo el puntero. */
function Featured({ item, onRead }: { item: KioskItem; onRead: () => void }) {
  const book = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  const pages = buildPages(item.data).length;
  const ribbon = RIBBON[item.status];

  function tilt(e: React.PointerEvent) {
    const el = book.current;
    if (!el || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateY(${(x * 16).toFixed(2)}deg) rotateX(${(-y * 10).toFixed(2)}deg) translateZ(0)`;
  }
  function untilt() {
    if (book.current) book.current.style.transform = "";
  }
  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/b/${item.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="kz-hero" aria-labelledby="kz-hero-title">
      <div className="kz-hero-book" onPointerMove={tilt} onPointerLeave={untilt}>
        <button ref={book} type="button" className="kz-book" onClick={onRead} aria-label={`Hojear ${item.title}`}>
          <Cover item={item} prefix="h-" />
        </button>
      </div>
      <div className="kz-hero-text">
        <span className="kz-kicker">{item.edited}</span>
        <h1 id="kz-hero-title">{item.title}</h1>
        <p className="kz-period">
          {item.periodLabel}
          {item.label && ` · ${item.label}`}
        </p>
        <p className="kz-meta">
          {item.models} {item.models === 1 ? "modelo" : "modelos"} · {pages} páginas · plantilla {TEMPLATES[item.data.template as TemplateKey]?.name ?? item.data.template}
        </p>
        <span className={`kz-ribbon inline ${ribbon.tone}`}>{ribbon.label}</span>
        <div className="kz-actions">
          <button type="button" className="kz-btn gold" onClick={onRead}>
            Hojear
          </button>
          <Link href={`/brochures/${item.id}`} className="kz-btn">
            Editar
          </Link>
          {isLive(item.status) && (
            <>
              <button type="button" className="kz-btn ghost" onClick={copyLink}>
                {copied ? "Link copiado" : "Copiar link"}
              </button>
              <a href={`/api/brochures/${item.slug}/pdf`} target="_blank" rel="noopener" className="kz-btn ghost">
                Descargar PDF
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** Fila de portadas que se desliza de lado. */
function Shelf({ id, title, items, onRead, withNew = false }: { id: string; title: string; items: KioskItem[]; onRead: (i: KioskItem) => void; withNew?: boolean }) {
  const row = useRef<HTMLUListElement>(null);
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section className="kz-shelf" aria-labelledby={id}>
      <div className="kz-shelf-head">
        <h2 id={id}>
          {title} <span>{items.length}</span>
        </h2>
        <div className="kz-shelf-arrows">
          <button type="button" onClick={() => scroll(-1)} aria-label={`Ver anteriores en ${title}`}>
            ‹
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label={`Ver siguientes en ${title}`}>
            ›
          </button>
        </div>
      </div>
      <ul className="kz-row" ref={row}>
        {withNew && (
          <li className="kz-card">
            <Link href="/brochures?crear=1" className="kz-cover kz-new">
              <span aria-hidden>+</span>
              Nuevo brochure
            </Link>
          </li>
        )}
        {items.map((item) => {
          const ribbon = RIBBON[item.status];
          return (
            <li key={item.id} className="kz-card">
              <button type="button" className="kz-cover" onClick={() => onRead(item)} aria-label={[`Hojear ${item.title}`, item.periodLabel, item.label].filter(Boolean).join(", ")}>
                <Cover item={item} prefix={`s${item.id.slice(0, 6)}-`} />
                <span className={`kz-ribbon ${ribbon.tone}`}>{ribbon.label}</span>
              </button>
              <Link href={`/brochures/${item.id}`} className="kz-card-title">
                {item.title}
              </Link>
              <span className="kz-card-sub">
                {item.label && (
                  <>
                    <strong>{item.label}</strong>
                    <br />
                  </>
                )}
                {item.periodLabel && `${item.periodLabel} · `}
                {item.models} {item.models === 1 ? "modelo" : "modelos"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Inicio: el brochure más reciente en grande y los demás en estanterías. */
export function Kiosk({ items, featuredId, fichas }: { items: KioskItem[]; featuredId: string | null; fichas: FichasSummary }) {
  const [reading, setReading] = useState<KioskItem | null>(null);
  const featured = items.find((i) => i.id === featuredId) ?? items[0];
  const published = items.filter((i) => isLive(i.status));
  const drafts = items.filter((i) => !isLive(i.status));

  return (
    <>
      {featured ? (
        <Featured item={featured} onRead={() => setReading(featured)} />
      ) : (
        <section className="kz-hero empty" aria-labelledby="kz-hero-title">
          <div className="kz-hero-text">
            <span className="kz-kicker">Brochures La Nuit</span>
            <h1 id="kz-hero-title">Todavía no hay brochures</h1>
            <p className="kz-meta">Arma el del mes o uno para un cliente con las fichas completas.</p>
            <div className="kz-actions">
              <Link href="/brochures?crear=1" className="kz-btn gold">
                Crear brochure
              </Link>
            </div>
          </div>
        </section>
      )}

      {published.length > 0 && <Shelf id="kz-pub" title="Publicados" items={published} onRead={setReading} />}
      <Shelf id="kz-draft" title="En borrador" items={drafts} onRead={setReading} withNew />

      <section className="kz-strip" aria-label="Fichas">
        <span>
          <strong>{fichas.total}</strong> fichas
        </span>
        {fichas.incomplete > 0 ? (
          <Link href="/fichas?ver=incompletas">
            <strong>{fichas.incomplete}</strong> por completar
          </Link>
        ) : (
          <span>Todas completas</span>
        )}
        {fichas.small > 0 && (
          <Link href="/fichas?ver=foto">
            <strong>{fichas.small}</strong> con foto pequeña
          </Link>
        )}
        <span className="kz-strip-links">
          <Link href="/fichas">Fichas</Link>
          <Link href="/biblioteca">Biblioteca</Link>
          <Link href="/fichas/nueva">Crear ficha</Link>
        </span>
      </section>

      {reading && <Reader key={reading.id} item={reading} onClose={() => setReading(null)} />}
    </>
  );
}

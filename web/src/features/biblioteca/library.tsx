"use client";

/* eslint-disable @next/next/no-img-element -- fotos ya optimizadas en el almacenamiento */
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import type { BrochureSettings } from "@/features/brochure/types";
import { FacetSelect, fold } from "@/components/facet-select";
import { formatSize, orientationOf, photoFits, sizeOf, type PageSlot } from "@/lib/images/sizes";
import { useUploadGuard } from "@/lib/leave-guard";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import { classifyLibraryPhoto, registerLibraryPhoto, removeLibraryPhoto, renameLibraryPhoto } from "./actions";
import type { LibraryPhoto } from "./data";
import { PhotoView } from "./photo-view";
import { SizeGuide } from "./size-guide";

/** Pestañas: todas, una por página y las que faltan por clasificar. */
export type LibraryTab = "todas" | PageSlot | "sin";
const PAGES: { key: PageSlot; label: string }[] = [
  { key: "cover", label: "Portada" },
  { key: "back", label: "Contraportada" },
  { key: "intro", label: "Introducción" },
  { key: "index", label: "Índice" },
  { key: "quote", label: "Cita" },
];
const TABS: { key: LibraryTab; label: string }[] = [{ key: "todas", label: "Todas" }, ...PAGES, { key: "sin", label: "Sin clasificar" }];
const SHAPES = [
  { value: "pagina", label: "Alcanzan para página completa" },
  { value: "vertical", label: "Verticales" },
  { value: "horizontal", label: "Horizontales" },
];

/** Nombre sugerido a partir del archivo: "showroom-bogota_2026.jpg" → "Showroom bogota 2026". */
function titleFromFile(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "";
}

/** Para qué páginas es una foto: se pueden marcar varias. */
function PagePicker({ value, onChange, label, disabled = false }: { value: PageSlot[]; onChange: (pages: PageSlot[]) => void; label: string; disabled?: boolean }) {
  return (
    <div className="page-picker" role="group" aria-label={label}>
      {PAGES.map(({ key, label: name }) => (
        <button key={key} type="button" aria-pressed={value.includes(key)} disabled={disabled} onClick={() => onChange(value.includes(key) ? value.filter((p) => p !== key) : [...value, key])}>
          {name}
        </button>
      ))}
    </div>
  );
}

export function Library({ photos, settings, initialTab = "todas" }: { photos: LibraryPhoto[]; settings: BrochureSettings; initialTab?: LibraryTab }) {
  const input = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<LibraryTab>(initialTab);
  const [shape, setShape] = useState("");
  // Las fotos nuevas toman el tipo de la pestaña abierta; se puede cambiar antes de subirlas.
  const [uploadPages, setUploadPages] = useState<PageSlot[]>(initialTab === "todas" || initialTab === "sin" ? [] : [initialTab]);
  const [query, setQuery] = useState("");
  const [upload, setUpload] = useState<{ done: number; total: number; errors: string[] } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<LibraryPhoto | null>(null);
  const [messages, setMessages] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [pending, start] = useTransition();

  useUploadGuard(upload !== null && upload.done < upload.total);

  async function onFiles(list: FileList | File[] | null) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const errors: string[] = [];
    setUpload({ done: 0, total: files.length, errors });
    for (const [i, file] of files.entries()) {
      const problem = checkImageFile(file);
      if (problem) {
        errors.push(`${file.name}: ${problem}`);
      } else {
        try {
          const url = await uploadImage({ file, folder: "biblioteca/foto", payload: { target: "biblioteca", kind: "portada" }, onProgress: () => {} });
          const result = await registerLibraryPhoto({ url, title: titleFromFile(file.name), pages: uploadPages });
          if (!result.ok) errors.push(`${file.name}: ${result.message}`);
        } catch (e) {
          console.error(e);
          errors.push(`${file.name}: no se pudo subir. Revisa tu conexión.`);
        }
      }
      setUpload({ done: i + 1, total: files.length, errors: [...errors] });
    }
    if (input.current) input.current.value = "";
  }

  function rename(p: LibraryPhoto, title: string) {
    if ((p.title ?? "") === title.trim()) return;
    start(async () => {
      const r = await renameLibraryPhoto(p.id, title);
      setMessages((m) => ({ ...m, [p.id]: { ok: r.ok, text: r.message } }));
    });
  }

  function classify(p: LibraryPhoto, pages: PageSlot[]) {
    start(async () => {
      const r = await classifyLibraryPhoto(p.id, pages);
      setMessages((m) => ({ ...m, [p.id]: { ok: r.ok, text: r.message } }));
    });
  }

  function remove(p: LibraryPhoto) {
    start(async () => {
      const r = await removeLibraryPhoto(p.id);
      setMessages((m) => ({ ...m, [p.id]: { ok: r.ok, text: r.message } }));
    });
  }

  const inTab = (p: LibraryPhoto, t: LibraryTab) => t === "todas" || (t === "sin" ? p.pages.length === 0 : p.pages.includes(t));
  const inShape = (p: LibraryPhoto, v: string) => {
    const size = sizeOf(p);
    return !v || (size !== null && (v === "pagina" ? photoFits(size).pagina : orientationOf(size) === v));
  };
  const named = (p: LibraryPhoto) => !query.trim() || fold(p.title ?? "").includes(fold(query.trim()));
  const list = (t: LibraryTab, v: string) => photos.filter((p) => inTab(p, t) && inShape(p, v) && named(p));
  const shown = list(tab, shape);

  return (
    <div className="library">
      <section
        className={`card dropzone${dragging ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); onFiles(e.dataTransfer.files); }}
        aria-labelledby="lib-subir"
      >
        <h2 id="lib-subir">Subir fotos</h2>
        <p className="muted small">
          Arrastra aquí una o varias fotos, o elígelas.
        </p>
        <div className="field">
          <span className="choices-label">¿Para qué página son?</span>
          <PagePicker value={uploadPages} onChange={setUploadPages} label="Página de las fotos nuevas" />
          <span className="help">{uploadPages.length ? "Puedes marcar varias." : "Sin marcar, quedan en Sin clasificar y las ordenas después."}</span>
        </div>
        <SizeGuide selected={uploadPages} />
        <div className="row">
          <input ref={input} type="file" multiple hidden accept={ALLOWED_IMAGE_TYPES.join(",")} onChange={(e) => onFiles(e.target.files)} aria-label="Fotos para la biblioteca" />
          <button type="button" className="btn" disabled={!!upload && upload.done < upload.total} onClick={() => input.current?.click()}>
            Elegir fotos
          </button>
          {upload && (
            <span className="small" role="status" aria-live="polite">
              {upload.done < upload.total ? `Subiendo ${upload.done + 1} de ${upload.total}…` : `Listo: ${upload.total - upload.errors.length} de ${upload.total} subidas.`}
            </span>
          )}
        </div>
        {upload && upload.errors.length > 0 && (
          <ul className="error-text small">
            {upload.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </section>

      <div className="filters">
        <div className="filter" role="group" aria-label="Fotos por página">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => {
                setTab(key);
                setUploadPages(key === "todas" || key === "sin" ? [] : [key]);
              }}
            >
              {label} <span className="muted">{list(key, shape).length}</span>
            </button>
          ))}
        </div>
        <div className="search">
          <label className="sr-only" htmlFor="lib-buscar">
            Buscar por nombre
          </label>
          <input id="lib-buscar" type="search" placeholder="Buscar por nombre" value={query} onChange={(e) => setQuery(e.target.value)} />
          <FacetSelect label="Filtrar por forma y tamaño" all="Cualquier forma" value={shape} options={SHAPES} count={(v) => list(tab, v).length} onChange={setShape} />
        </div>
      </div>

      {photos.length === 0 ? (
        <p className="card muted">Todavía no hay fotos en la biblioteca. Sube las que quieras usar en las páginas de tus brochures.</p>
      ) : shown.length === 0 ? (
        <p className="card muted">{tab !== "todas" && !query && !shape ? "Todavía no hay fotos de este tipo. Súbelas aquí, o marca la página en una foto que ya tengas." : "Ninguna foto coincide con el filtro."}</p>
      ) : (
        <ul className="lib-grid">
          {shown.map((p) => {
            const size = sizeOf(p);
            const fits = size ? photoFits(size) : null;
            const msg = messages[p.id];
            return (
              <li key={p.id} className="card lib-card">
                <button type="button" className="lib-thumb" onClick={() => setPreview(p)} aria-label={`Ver ${p.title ?? "foto"} en la página`}>
                  <img src={p.screenUrl} alt="" loading="lazy" />
                </button>
                <input
                  className="lib-title"
                  defaultValue={p.title ?? ""}
                  placeholder="Sin nombre"
                  aria-label="Nombre de la foto"
                  onBlur={(e) => rename(p, e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                />
                {size && (
                  <span className="small muted">
                    {formatSize(size)} · {orientationOf(size)}
                  </span>
                )}
                {fits && (
                  <span className="chips">
                    {fits.pagina ? <span className="chip ok">Portada y contraportada</span> : <span className="chip warn">Pequeña para página completa</span>}
                    {!fits.pagina && fits.portadaParcial && <span className="chip ok">Portada Revista y Color</span>}
                    {fits.interior ? <span className="chip ok">Introducción e índice</span> : <span className="chip warn">Pequeña para introducción</span>}
                  </span>
                )}
                <PagePicker value={p.pages} onChange={(pages) => classify(p, pages)} label={`Páginas de ${p.title ?? "la foto"}`} disabled={pending} />
                {p.usedIn.length > 0 && (
                  <span className="small muted">
                    Se usa en:{" "}
                    {p.usedIn.map((b, i) => (
                      <span key={b.id}>
                        {i > 0 && ", "}
                        <Link href={`/brochures/${b.id}`}>{b.title}</Link>
                      </span>
                    ))}
                  </span>
                )}
                <div className="row">
                  <button type="button" className="btn ghost small-btn" onClick={() => setPreview(p)}>
                    Ver en la página
                  </button>
                  <button type="button" className="btn ghost small-btn" disabled={pending} onClick={() => remove(p)}>
                    Quitar
                  </button>
                </div>
                {msg && (
                  <span className={`small ${msg.ok ? "ok-text" : "error-text"}`} role="status">
                    {msg.text}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Abre en la página de la pestaña donde se está; si no, en la primera para la que está clasificada. */}
      {preview && (
        <PhotoView
          photos={shown}
          photo={preview}
          settings={settings}
          initialPage={tab !== "todas" && tab !== "sin" ? tab : (preview.pages[0] ?? "cover")}
          onPhoto={setPreview}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

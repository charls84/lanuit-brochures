/* eslint-disable @next/next/no-img-element -- las páginas se imprimen a PDF: las imágenes ya vienen redimensionadas desde el almacenamiento */
import "./brochure.css";
import type { ReactNode } from "react";
import { LaNuitLogo } from "@/components/la-nuit-logo";
import { isLogoTagline } from "@/lib/marca/logo";
import { brochureFontClasses, typographyStyle } from "./fonts";
import { lookAttributes } from "./look";
import { buildPages, cutoffLabel, type Page } from "./pages";
import { formatFor, orientation, pickPhoto } from "./photos";
import { contactHref } from "./contact";
import { textsOf } from "./texts";
import type { PhotoFormat } from "@/lib/images/sizes";
import type { BrochureData, BrochureModel, PageImage, PageTexts, PhotoChoice } from "./types";
import type { Framing } from "@/lib/db/schema";

/** "print" usa la versión para el PDF; "screen" la versión liviana para el link. */
export type ImageMode = "print" | "screen";

const KIND_LABEL: Record<string, string> = { apliques: "Aplique", piso: "Lámpara de pie", mesa: "Lámpara de mesa", descolgadas: "Suspensión" };

function src(image: PageImage, mode: ImageMode) {
  return mode === "print" ? image.printUrl : image.screenUrl;
}

function Photo({ image, framing, mode, alt = "", missing = "Falta la foto de ambiente" }: { image: PageImage | null; framing?: Framing; mode: ImageMode; alt?: string; missing?: string }) {
  if (!image) {
    return (
      <div className="ph none">
        <span>{missing}</span>
      </div>
    );
  }
  const f = framing ?? { x: 50, y: 50, zoom: 1 };
  return (
    <div className="ph">
      <img
        src={src(image, mode)}
        alt={alt}
        // En pantalla las fotos se cargan al acercarse; para el PDF se cargan todas de una vez.
        loading={mode === "screen" ? "lazy" : undefined}
        style={{ objectPosition: `${f.x}% ${f.y}%`, transform: `scale(${f.zoom})`, transformOrigin: `${f.x}% ${f.y}%` }}
      />
    </div>
  );
}

/** La foto de un modelo en el formato que pide la página. */
function ModelPhoto({ model, format, mode }: { model: BrochureModel; format: PhotoFormat; mode: ImageMode }) {
  const pick = pickPhoto(model, format);
  return <Photo image={pick?.image ?? null} framing={pick?.framing} mode={mode} alt={`${model.name}, foto de ambiente`} />;
}

function ChoicePhoto({ choice, mode }: { choice: PhotoChoice; mode: ImageMode }) {
  return <Photo image={choice?.image ?? null} framing={choice?.framing} mode={mode} missing="Falta una foto" />;
}

function Foot({ n }: { n: number }) {
  return (
    <>
      <div className="band" />
      <div className="foot">
        <LaNuitLogo variant="mono" tagline={false} />
      </div>
      <div className="num">{n}</div>
    </>
  );
}

function Brand({ model, mode }: { model: BrochureModel; mode: ImageMode }) {
  return <div className="brand">{model.brandLogo ? <img src={src(model.brandLogo, mode)} alt={model.brand} /> : model.brand}</div>;
}

/** Desde cuántas letras un texto se considera largo y usa un tamaño un poco menor en pantalla. */
const LONG_BODY = 215;

function ModelText({ model, b, mode }: { model: BrochureModel; b: BrochureData; mode: ImageMode }) {
  return (
    <div className={`m-txt${model.body.length > LONG_BODY ? " long" : ""}`}>
      {b.showKicker && (
        <div className="kick">
          {model.brand} · {KIND_LABEL[model.category] ?? model.category}
        </div>
      )}
      <h3>
        {model.name}
        {model.variant && <small className="var">{model.variant}</small>}
        {model.comingSoon && <span className="soon">Llega pronto</span>}
      </h3>
      {b.showDesigner && model.designer && <div className="cred">Diseño de {model.designer}</div>}
      <p>{model.body.trim() ? model.body : <em>Falta el texto</em>}</p>
      {(model.product || model.dimension) && (
        <div className="extra">
          {model.product && (
            <div className="prod">
              <img src={src(model.product, mode)} alt={`${model.name}, foto de producto`} loading={mode === "screen" ? "lazy" : undefined} />
            </div>
          )}
          {model.dimension && (
            <div className="dw">
              <img src={src(model.dimension, mode)} alt={`Dimensiones de ${model.name}`} loading={mode === "screen" ? "lazy" : undefined} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Logo de portada y contraportada: el oficial, o el que se haya subido en Ajustes.
 * Cada plantilla lo lleva en la versión que se lee sobre su fondo: foto, panel blanco (Revista) o color del mes (Color).
 */
function Logo({ b, mode, place }: { b: BrochureData; mode: ImageMode; place: "cover" | "back" }) {
  const own = b.settings.logo;
  const { tagline } = textsOf(b);
  const withTagline = !own && isLogoTagline(tagline);
  const variant = place === "back" ? "oscuro" : b.template === "revista" ? "claro" : b.template === "color" ? "mono" : "oscuro";
  return (
    <>
      <div className="logo">{own ? <img src={src(own, mode)} alt="La Nuit" /> : <LaNuitLogo variant={variant} tagline={withTagline} />}</div>
      {place === "cover" && !withTagline && tagline && <div className="tag">{tagline}</div>}
    </>
  );
}

/** Renglones sueltos; los que quedaron vacíos no dejan espacio. */
function Lines({ lines }: { lines: string[] }) {
  return (
    <div className="sub">
      {lines.filter(Boolean).map((line, i) => (
        <div key={i}>{line}</div>
      ))}
    </div>
  );
}

/** Datos de contacto de la contraportada: abren WhatsApp, el sitio o Instagram, también en el PDF. */
function Contact({ texts }: { texts: PageTexts }) {
  return (
    <div className="sub">
      {(["web", "whatsapp", "instagram"] as const).map((key) => {
        if (!texts[key]) return null;
        const href = contactHref(key, texts[key]);
        return (
          <div key={key}>
            {href ? (
              <a className="contact" href={href} target="_blank" rel="noopener noreferrer">
                {texts[key]}
              </a>
            ) : (
              texts[key]
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Ancla de cada página numerada: el índice enlaza a ellas (en el link y en el PDF). */
export function pageAnchor(n: number, prefix = "") {
  return `${prefix}p-${n}`;
}

export function PageView({ page, b, mode, anchorPrefix = "" }: { page: Page; b: BrochureData; mode: ImageMode; /** Para mostrar las mismas páginas dos veces en una pantalla sin repetir ids. */ anchorPrefix?: string }) {
  const anchor = "number" in page ? pageAnchor(page.number, anchorPrefix) : undefined;
  const t = textsOf(b);
  switch (page.type) {
    case "cover":
      return (
        <div id={anchor} className="pg cover">
          <ChoicePhoto choice={page.photo} mode={mode} />
          <div className="cv">
            <Logo b={b} mode={mode} place="cover" />
            <Lines lines={[t.coverTitle, t.coverMonth]} />
          </div>
        </div>
      );
    case "intro":
      return (
        <div id={anchor} className="pg intro">
          <div className={`i-txt${t.introTitle.length + t.introText.length > 210 ? " long" : ""}`}>
            <h4>{t.introTitle}</h4>
            {t.introText && <p>{t.introText}</p>}
          </div>
          <div className="i-ph">
            <ChoicePhoto choice={page.photo} mode={mode} />
          </div>
          <div className="note">
            {b.stockCutoff ? `Stock al ${cutoffLabel(b.stockCutoff)}. ` : ""}
            {t.availabilityNote}
          </div>
          <div className="brands">
            {page.brands.map((brand) => (
              <span key={brand.name}>{brand.logo ? <img src={src(brand.logo, mode)} alt={brand.name} /> : brand.name}</span>
            ))}
          </div>
          <div className="foot">
            <LaNuitLogo variant="mono" tagline={false} />
          </div>
          <div className="num">{page.number}</div>
        </div>
      );
    case "index":
      return (
        <div id={anchor} className="pg index">
          <div className="x-txt">
            <h4>{t.indexTitle}</h4>
            {page.rows.map((row) =>
              "heading" in row ? (
                <div className="x-head" key={row.heading}>
                  {row.heading}
                </div>
              ) : (
                <a className="x-row" key={`${row.name}-${row.page}`} href={`#${pageAnchor(row.page, anchorPrefix)}`}>
                  <span>{row.name}</span>
                  <span>{row.page}</span>
                </a>
              ),
            )}
          </div>
          <div className="x-ph">
            <ChoicePhoto choice={page.photo} mode={mode} />
          </div>
          <Foot n={page.number} />
        </div>
      );
    case "featured":
      return (
        <div id={anchor} className="pg feat">
          <ModelPhoto model={page.model} format="completa" mode={mode} />
          <div className="ft">
            <div className="kick">
              {page.model.brand} · {KIND_LABEL[page.model.category] ?? page.model.category}
            </div>
            <h3>{page.model.name}</h3>
          </div>
          <div className="num">{page.number}</div>
        </div>
      );
    case "model":
      return orientation(page.model) === "horizontal" ? (
        <div id={anchor} className="pg lb">
          <div className="m-ph">
            <ModelPhoto model={page.model} format={formatFor(b.template, orientation(page.model))} mode={mode} />
            <Brand model={page.model} mode={mode} />
          </div>
          <ModelText model={page.model} b={b} mode={mode} />
          <Foot n={page.number} />
        </div>
      ) : (
        <div id={anchor} className="pg la">
          <ModelText model={page.model} b={b} mode={mode} />
          <div className="m-ph">
            <ModelPhoto model={page.model} format={formatFor(b.template, orientation(page.model))} mode={mode} />
            <Brand model={page.model} mode={mode} />
          </div>
          <Foot n={page.number} />
        </div>
      );
    case "quote":
      return (
        <div id={anchor} className={`pg quote${page.photo ? " with-photo" : ""}`}>
          {page.photo && <ChoicePhoto choice={page.photo} mode={mode} />}
          <div className="q">
            <blockquote>“{b.quote?.text}”</blockquote>
            {b.quote?.author && <cite>{b.quote.author}</cite>}
          </div>
          <Foot n={page.number} />
        </div>
      );
    case "back":
      return (
        <div id={anchor} className="pg backc">
          <ChoicePhoto choice={page.photo} mode={mode} />
          <div className="cv">
            <Logo b={b} mode={mode} place="back" />
            {t.closing && <p className="closing">{t.closing}</p>}
            <Contact texts={t} />
          </div>
        </div>
      );
  }
}

/** Todas las páginas del brochure, con las tipografías de la plantilla. */
/**
 * Contenedor de las páginas: aplica la plantilla, el color del mes y la tipografía del brochure.
 * Toda página del brochure (link, PDF, vistas previas) va dentro de uno.
 */
export function BrochureFrame({ b, className = "", children }: { b: Pick<BrochureData, "template" | "accent" | "titleFont" | "textFont">; className?: string; children: ReactNode }) {
  const look = lookAttributes(b.template, b.accent);
  return (
    <div className={`brochure ${brochureFontClasses} ${className}`} {...look} style={{ ...look.style, ...typographyStyle(b.titleFont, b.textFont) }}>
      {children}
    </div>
  );
}

/** Todas las páginas del brochure, con su plantilla, color y tipografía. */
export function BrochurePages({ b, mode, className = "", anchorPrefix = "" }: { b: BrochureData; mode: ImageMode; className?: string; anchorPrefix?: string }) {
  const pages = buildPages(b);
  return (
    <BrochureFrame b={b} className={className}>
      {pages.map((page, i) => (
        <PageView key={i} page={page} b={b} mode={mode} anchorPrefix={anchorPrefix} />
      ))}
    </BrochureFrame>
  );
}

export function pageCount(b: BrochureData): number {
  return buildPages(b).length;
}

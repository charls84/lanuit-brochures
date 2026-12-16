import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { modelFraming, type Page } from "@/features/brochure/pages";
import { TEXT_INFO, TEXT_KEYS } from "@/features/brochure/texts";
import type { PageTexts } from "@/features/brochure/types";
import type { FichaView } from "@/features/fichas/data";
import { fullName } from "@/features/fichas/status";
import { missingForBrochure } from "@/lib/db/validation";
import { MIN_SIZE, ambientMinimum, formatSize, isLargeEnough, slotMinimum, type Size } from "@/lib/images/sizes";
import { SLOTS, SLOT_LABELS, isComplete, type BuilderState, type PageTab, type Slot } from "../model";

export type StepKey = "modelos" | "diseno" | "fotos" | "publicar";

/** Un punto de la revisión antes de publicar. "falta" impide publicar; "aviso" no. */
export type Check = { level: "falta" | "aviso" | "listo"; text: string; fix?: { label: string; step: StepKey; slot?: PageTab } | { label: string; href: string } };

const listNames = (names: string[]) => (names.length <= 6 ? names.join(", ") : `${names.slice(0, 5).join(", ")} y ${names.length - 5} más`);
const sizeOf = (a: { width: number | null; height: number | null } | null | undefined): Size | null => (a?.width && a.height ? { width: a.width, height: a.height } : null);

/** Ficha cuya foto de ambiente está puesta en una página, si esa ficha no está en el brochure. */
export function strangerIn(slot: Slot, s: BuilderState, fichas: FichaView[]): FichaView | null {
  const choice = s[slot];
  if (!choice) return null;
  const ficha = fichas.find((f) => f.photos.ambiente?.id === choice.assetId);
  return ficha && !s.items.some((i) => i.fichaId === ficha.id) ? ficha : null;
}

export function reviewBrochure(s: BuilderState, pages: Page[], fichas: FichaView[], texts: PageTexts, rivals: { id: string; name: string }[] = []): Check[] {
  const checks: Check[] = [];
  const chosen = s.items.flatMap((i) => {
    const f = fichas.find((x) => x.id === i.fichaId);
    return f ? [{ item: i, f }] : [];
  });
  const goModels = { label: "Ir a Modelos", step: "modelos" as const };

  if (chosen.length === 0) return [{ level: "falta", text: "Elige al menos un modelo.", fix: goModels }];
  checks.push({ level: "listo", text: `${chosen.length} ${chosen.length === 1 ? "modelo" : "modelos"} en ${pages.length} páginas. El índice y la numeración se arman solos.` });

  for (const r of rivals) {
    checks.push({ level: "aviso", text: `Ya hay otra opción publicada de este mes: «${r.name}». Si publicas esta también, los dos links van a funcionar.`, fix: { label: "Abrir la publicada", href: `/brochures/${r.id}` } });
  }

  for (const { f } of chosen.filter(({ f }) => !isComplete(f))) {
    checks.push({ level: "falta", text: `A ${fullName(f)} le falta ${missingForBrochure({ body: f.body, ambientAssetId: f.photos.ambiente?.id ?? null }).join(" y ")}.`, fix: { label: "Completar ficha", href: `/fichas/${f.id}` } });
  }

  for (const slot of SLOTS) {
    const stranger = strangerIn(slot, s, fichas);
    if (stranger) checks.push({ level: "aviso", text: `${SLOT_LABELS[slot]}: la foto es de ${fullName(stranger)}, que no está en este brochure.`, fix: { label: "Cambiar foto", step: "fotos", slot } });
  }
  if (s.quoteEnabled && !s.quoteText.trim()) checks.push({ level: "aviso", text: "La página de cita está activada pero no tiene texto, así que no va a salir.", fix: { label: "Escribir la cita", step: "fotos", slot: "quote" } });
  for (const key of TEXT_KEYS) {
    const { page, label, fits } = TEXT_INFO[key];
    if (texts[key].length > fits) checks.push({ level: "aviso", text: `${SLOT_LABELS[page]}: "${label}" es largo (${texts[key].length} letras) y puede no caber.`, fix: { label: "Ver el texto", step: "fotos", slot: page } });
  }

  const smallSlots = SLOTS.filter((slot) => slot !== "back" || s.back).flatMap((slot) => {
    const page = pages.find((p) => p.type === slot);
    const size = page && "photo" in page ? sizeOf(page.photo?.image) : null;
    const min = slotMinimum(slot, s.template);
    return size && !isLargeEnough(size, min, s[slot]?.framing.zoom ?? 1) ? [{ slot, size, min }] : [];
  });
  for (const { slot, size, min } of smallSlots) {
    checks.push({ level: "aviso", text: `${SLOT_LABELS[slot]}: la foto es pequeña y puede verse borrosa impresa. Mide ${formatSize(size)}; se recomienda ${formatSize(min)}.`, fix: { label: "Cambiar foto", step: "fotos", slot } });
  }

  const small = chosen.filter(({ f, item }) => {
    const size = sizeOf(f.photos.ambiente);
    return size && !isLargeEnough(size, item.featured ? MIN_SIZE.paginaCompleta : ambientMinimum(s.template, size), (item.featured ? f.framing : modelFraming(f, s.template)).zoom);
  });
  if (small.length) {
    checks.push({
      level: "aviso",
      text: `${small.length === 1 ? "Un modelo tiene" : `${small.length} modelos tienen`} la foto pequeña para la plantilla ${TEMPLATES[s.template as TemplateKey]?.name ?? s.template}: ${listNames(small.map(({ f }) => fullName(f)))}.`,
      fix: small.length === 1 ? { label: "Abrir ficha", href: `/fichas/${small[0].f.id}` } : { label: "Ver fichas con foto pequeña", href: "/fichas?ver=foto" },
    });
  }
  if (!s.stockCutoff) checks.push({ level: "aviso", text: "Sin fecha de corte: la introducción no dice a qué día corresponde el stock.", fix: { label: "Poner fecha", step: "fotos", slot: "intro" } });
  return checks;
}

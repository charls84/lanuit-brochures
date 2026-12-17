import type { PageTexts } from "./types";

export type ContactKey = "web" | "whatsapp" | "instagram";

/**
 * Dirección real de cada dato de contacto, a partir de como está escrito en el brochure
 * ("+57 313 807 9027", "www.lanuit.net.co", "@lanuit.co"). Si no se reconoce, no hay enlace y queda como texto.
 */
export function contactHref(key: ContactKey, value: string, message?: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (key === "whatsapp") {
    const digits = text.replace(/\D/g, "");
    // Un celular colombiano escrito sin el 57 también funciona.
    const phone = digits.length === 10 && digits.startsWith("3") ? `57${digits}` : digits;
    if (phone.length < 11 || phone.length > 15) return null;
    return `https://wa.me/${phone}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
  }
  if (key === "instagram") {
    const user = text.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "");
    return /^[\w.]{1,30}$/.test(user) ? `https://www.instagram.com/${user}/` : null;
  }
  const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return /^https?:\/\/[^\s/]+\.[^\s/]{2,}/i.test(url) ? url : null;
}

/** Mensaje para La Nuit con el brochure y los modelos que se están viendo. */
export function inquiry(texts: PageTexts, models: string[]): string {
  const brochure = `"${texts.coverTitle}${texts.coverMonth ? `, ${texts.coverMonth.toLowerCase().replace(",", "")}` : ""}"`;
  if (models.length === 0) return `Hola, estoy viendo el brochure ${brochure} y quiero más información.`;
  return `Hola, estoy viendo el brochure ${brochure} y me interesa${models.length > 1 ? "n" : ""} ${models.join(" y ")}.`;
}

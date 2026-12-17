/**
 * Música de fondo al hojear: se elige en cada brochure. La primera es la que traen los brochures nuevos.
 * Son pistas de Mixkit con licencia gratuita para uso comercial en la web; autores y fuente en `docs/musica.md`.
 */
export const TRACKS = {
  "romantic-02": { name: "Romantic 02", about: "Lounge tranquilo y melódico" },
  majestic: { name: "Majestic", about: "Chill out de playa" },
  "see-line-funk": { name: "See Line Funk", about: "Chill out con aire de moda" },
  "hip-hop-01": { name: "Hip Hop 01", about: "Lounge con ritmo urbano" },
  "hip-hop-two": { name: "Hip Hop Two", about: "Lounge con ritmo marcado" },
} as const;

export type TrackKey = keyof typeof TRACKS;
export const TRACK_KEYS = Object.keys(TRACKS) as [TrackKey, ...TrackKey[]];
/** También es el valor por defecto de la columna `brochures.music`: si cambia aquí, hace falta una migración. */
export const DEFAULT_TRACK: TrackKey = "romantic-02";

/** Se avisa en `document` al abrir el lector: lo que esté sonando en la pantalla de atrás se detiene. */
export const READER_OPENED = "lanuit:lector-abierto";

export const trackUrl = (key: TrackKey) => `/musica/${key}.aac`;

/**
 * La pista de un brochure, o null si va sin música. Las versiones publicadas antes de que se pudiera elegir
 * no traen el dato: suenan con la pista por defecto.
 */
export function trackOf(music: string | null | undefined): TrackKey | null {
  if (music === null) return null;
  return TRACK_KEYS.find((k) => k === music) ?? DEFAULT_TRACK;
}

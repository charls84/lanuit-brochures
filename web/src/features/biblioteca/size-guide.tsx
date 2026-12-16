import { MIN_SIZE, formatSize, shapeOf, slotMinimum, type PageSlot } from "@/lib/images/sizes";

const ROWS: { slot: PageSlot; label: string; note?: string }[] = [
  { slot: "cover", label: "Portada", note: `En Revista basta ${formatSize(MIN_SIZE.portadaRevista)}; en Color, ${formatSize(MIN_SIZE.portadaColor)}.` },
  { slot: "back", label: "Contraportada", note: "Página completa, en todas las plantillas." },
  { slot: "intro", label: "Introducción" },
  { slot: "index", label: "Índice" },
  { slot: "quote", label: "Cita", note: "Página completa, detrás del texto." },
];

/** Qué medida necesita la foto de cada página, con su forma dibujada. Marca las páginas elegidas para subir. */
export function SizeGuide({ selected = [] }: { selected?: PageSlot[] }) {
  return (
    <div className="size-guide">
      <span className="choices-label">Medidas mínimas</span>
      <ul>
        {ROWS.map(({ slot, label, note }) => {
          const size = slotMinimum(slot, "galeria");
          return (
            <li key={slot} className={selected.includes(slot) ? "on" : undefined}>
              <span className="size-shape" aria-hidden>
                <span style={{ aspectRatio: `${size.width} / ${size.height}` }} />
              </span>
              <span className="size-text">
                <strong>{label}</strong>
                <span className="size-px">{formatSize(size)}</span>
                <span className="small muted">
                  {shapeOf(size)}. {note}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="help">
        Una foto vertical de {formatSize(MIN_SIZE.portada)} o más sirve para todas. Si es más grande, se ajusta sola. JPG, PNG o WebP, hasta 30 MB.
      </p>
    </div>
  );
}

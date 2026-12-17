import { formatSize, isLargeEnough, minimumFor, sizeOf } from "@/lib/images/sizes";
import type { AssetView } from "./data";

/** Medidas del dibujo o de la foto de producto, y aviso si se verá borrosa. Solo informa: no bloquea. */
export function PhotoInfo({ kind, asset }: { kind: "dibujo" | "producto"; asset: AssetView | null }) {
  const size = sizeOf(asset);
  const min = minimumFor(kind);
  if (!size) return <p className="small muted">Mínimo: {formatSize(min)}.</p>;
  if (isLargeEnough(size, min)) return <p className="small muted">Mide {formatSize(size)}. El tamaño alcanza.</p>;
  return (
    <div className="notice-box small" role="status">
      <strong>La imagen es pequeña.</strong> Mide {formatSize(size)} y se verá borrosa. Sube una de al menos {formatSize(min)}.
    </div>
  );
}

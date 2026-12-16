import type { AssetView } from "./data";
import { formatSize, isLargeEnough, minimumFor, orientationOf, type PhotoKind } from "@/lib/images/sizes";
import { PhotoGuide } from "./photo-guide";

/**
 * Medidas de la imagen. La foto de ambiente lleva la guía de medidas; cómo queda en cada plantilla se ve en PhotoFit.
 * Solo informa: no bloquea.
 */
export function PhotoInfo({ kind, asset }: { kind: PhotoKind; asset: AssetView | null }) {
  const size = asset?.width && asset.height ? { width: asset.width, height: asset.height } : null;

  if (kind === "ambiente") {
    if (!size) return <PhotoGuide />;
    const horizontal = orientationOf(size) === "horizontal";
    return (
      <div className="info small">
        <p>
          Mide {formatSize(size)}. Es {horizontal ? "horizontal: va arriba del texto" : "vertical: va a la derecha del texto"}.
        </p>
        <details>
          <summary>Ver medidas recomendadas</summary>
          <PhotoGuide />
        </details>
      </div>
    );
  }

  const min = minimumFor(kind);
  if (!size) {
    return (
      <div className="info small muted">
        <p>Mínimo: {formatSize(min)}.</p>
      </div>
    );
  }
  return (
    <div className="info small">
      <p>Mide {formatSize(size)}.</p>
      {isLargeEnough(size, min) ? (
        <p className="ok-text">El tamaño alcanza (mínimo {formatSize(min)}).</p>
      ) : (
        <div className="notice-box" role="status">
          <strong>La imagen es pequeña.</strong> Se verá borrosa en el brochure. Sube una de al menos {formatSize(min)}.
        </div>
      )}
    </div>
  );
}

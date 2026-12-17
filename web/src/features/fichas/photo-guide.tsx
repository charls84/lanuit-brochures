import { FORMATS, PHOTO_FORMATS, formatSize } from "@/lib/images/sizes";

/** Qué fotos de ambiente conviene pedir: la medida de cada formato, su forma y dónde debe quedar la lámpara. */
export function PhotoGuide() {
  return (
    <div className="photo-guide">
      <ul>
        {PHOTO_FORMATS.map((key) => {
          const { name, use, lamp, ideal } = FORMATS[key];
          return (
            <li key={key}>
              <span className="format-shape" aria-hidden>
                <span className={ideal.width > ideal.height ? "wide" : undefined} style={{ aspectRatio: `${ideal.width} / ${ideal.height}` }} />
              </span>
              <span className="size-text">
                <strong>{name}</strong>
                <span className="size-px">{formatSize(ideal)}</span>
                <span className="small muted">
                  {use}. {lamp}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="help">Con una sola foto alcanza: se adapta a los demás formatos. Evita las cuadradas, que son las que más se recortan. JPG, PNG o WebP, hasta 30 MB.</p>
    </div>
  );
}

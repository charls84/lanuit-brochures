import { RECOMMENDED, formatSize } from "@/lib/images/sizes";

const SHAPES = [
  { key: "vertical", name: "Vertical", use: "Sirve para todas las plantillas y para destacar el modelo a página completa.", lamp: "Pon la lámpara en la mitad central, con aire a los lados." },
  { key: "horizontal", name: "Horizontal", use: "Sirve para todas las plantillas, pero no para destacar el modelo.", lamp: "Centra la lámpara y deja aire arriba y abajo." },
] as const;

/** Qué foto de ambiente conviene pedir o elegir: medida, forma y dónde debe quedar la lámpara para que ninguna plantilla la corte. */
export function PhotoGuide() {
  return (
    <div className="photo-guide">
      <span className="choices-label">Medidas recomendadas</span>
      <ul>
        {SHAPES.map(({ key, name, use, lamp }) => (
          <li key={key}>
            <span className={`guide-shape ${key}`} aria-hidden style={{ aspectRatio: `${RECOMMENDED[key].width} / ${RECOMMENDED[key].height}` }}>
              <span>Lámpara</span>
            </span>
            <span className="size-text">
              <strong>{name}</strong>
              <span className="size-px">{formatSize(RECOMMENDED[key])} o más</span>
              <span className="small muted">
                {use} {lamp}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="help">Evita las fotos cuadradas: son las que más se recortan. Si la foto es más grande, se ajusta sola. JPG, PNG o WebP, hasta 30 MB.</p>
    </div>
  );
}

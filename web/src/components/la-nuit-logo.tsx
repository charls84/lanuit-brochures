import { useId } from "react";
import { LOGO_AXIS, LOGO_GOLD, LOGO_PATHS, LOGO_VIEWBOX, type LogoVariant } from "@/lib/marca/logo";

/** Logo oficial de La Nuit. El ancho se da por CSS; con tagline={false} van solo las letras, para tamaños pequeños. */
export function LaNuitLogo({ variant, tagline = true, className }: { variant: LogoVariant; tagline?: boolean; className?: string }) {
  const id = useId();
  const gold = variant === "mono" ? null : LOGO_GOLD[variant];
  return (
    <svg className={className} viewBox={tagline ? LOGO_VIEWBOX.full : LOGO_VIEWBOX.letters} role="img" aria-label="La Nuit">
      {gold && (
        <linearGradient id={id} gradientUnits="userSpaceOnUse" {...LOGO_AXIS}>
          {gold.stops.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
      )}
      <path fill={gold ? `url(#${id})` : "currentColor"} fillRule="evenodd" d={LOGO_PATHS.letters} />
      {tagline && <path fill={gold ? gold.tagline : "currentColor"} fillRule="evenodd" d={LOGO_PATHS.tagline} />}
    </svg>
  );
}

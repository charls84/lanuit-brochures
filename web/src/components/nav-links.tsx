"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const SECTIONS = [
  { href: "/brochures", label: "Brochures" },
  { href: "/fichas", label: "Fichas" },
  { href: "/biblioteca", label: "Biblioteca" },
  { href: "/marcas", label: "Marcas" },
  { href: "/ajustes", label: "Ajustes" },
] as const;

/** Menú principal con la sección actual marcada. Lee la dirección, así que va dentro de Suspense. */
export function NavLinks() {
  const path = usePathname();
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/fichas" && path.startsWith("/carga-inicial")) || (href === "/brochures" && path.startsWith("/print/"));
  return (
    <nav className="nav" aria-label="Secciones">
      {SECTIONS.map((s) => (
        <Link key={s.href} href={s.href} aria-current={isActive(s.href) ? "page" : undefined}>
          {s.label}
        </Link>
      ))}
    </nav>
  );
}

/** El mismo menú sin sección marcada: se muestra mientras se resuelve la dirección. */
export function NavLinksFallback() {
  return (
    <nav className="nav" aria-label="Secciones">
      {SECTIONS.map((s) => (
        <Link key={s.href} href={s.href}>
          {s.label}
        </Link>
      ))}
    </nav>
  );
}

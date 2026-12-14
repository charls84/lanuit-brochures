# Brochures La Nuit

Plataforma para armar los brochures de producto de La Nuit Iluminación: fichas de modelo, armado del brochure, aprobación de César Ortiz y publicación en PDF y link.

Proyecto de DOUX.WORK.

## Estructura

- `web/` — aplicación real (Next.js 16 + Drizzle + Neon). Es lo que publica Vercel.
- `web/public/prototipo/` — prototipo clicable con datos de muestra, servido en `/prototipo`.
- `docs/plan-v2.md` — decisiones de producto, alcance del MVP y pendientes.
- `.claude/PRPs/` — plan de cada fase de construcción.

## Ambientes

| Ambiente | Rama | Vercel | Base de datos |
|---|---|---|---|
| Producción | `main` | Production | `lanuit-prod` |
| Staging | `staging` | Preview | `lanuit-staging` |

- El trabajo se hace en `staging`. No se sube nada a `main` hasta pasar la aplicación a producción.
- Las claves de Neon viven en Vercel, marcadas como sensibles. No se guardan en el repositorio ni en el computador.
- Las migraciones se aplican solas en cada despliegue de staging (`web/scripts/migrate.mjs`). En producción y en el computador no corren todavía.

## Trabajar en el computador

```
cd web
npm install
npm run dev
```

Luego abrir http://localhost:3000. Sin claves de Neon, la página muestra la base de datos como "Sin conexión": es lo esperado.

Comandos útiles:

- `npm run typecheck` y `npm run lint` — revisar el código.
- `npm run db:generate` — crear una migración después de cambiar `web/src/lib/db/schema.ts`.
- `node web/scripts/serve-prototype.mjs` — ver solo el prototipo en http://localhost:4173.

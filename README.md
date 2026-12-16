# Brochures La Nuit

Plataforma para armar los brochures de producto de La Nuit Iluminación: fichas de modelo, armado del brochure y publicación como link y PDF. Sofía arma, revisa y publica; no hay paso de aprobación.

Proyecto de DOUX.WORK.

## Estructura

- `web/` — aplicación real (Next.js 16 + Drizzle + Neon). Es lo que publica Vercel.
- `docs/prototipo/` — primer prototipo clicable, como referencia. No forma parte de la aplicación.
- `herramientas/carga-inicial/` — scripts que sacan las fichas de los PDF de Canva y arman el paquete de carga. Se importa en `/carga-inicial`, una pantalla sin botón en el menú.
- `docs/plan-v2.md` — decisiones de producto, alcance del MVP y pendientes.
- `docs/Catalogos Actuales/`, `docs/Fotos Colecciones/`, `docs/carga-inicial/` — material de La Nuit. Vive solo en el computador: no se sube al repositorio.
- `.claude/PRPs/` — plan de cada fase de construcción.

## Ambientes

| Ambiente | Rama | Vercel | Base de datos |
|---|---|---|---|
| Producción | `main` | Production | `lanuit-prod` |
| Staging | `staging` | Preview | `lanuit-staging` |

- El trabajo se hace en `staging`. No se sube nada a `main` hasta pasar la aplicación a producción.
- Producción no tiene nada publicado desde el 14 dic 2026 (se retiró el prototipo): su dirección responde "no encontrado" hasta publicar `main`.
- No pausar el proyecto en Vercel para sacar producción de línea: la pausa también bloquea los despliegues nuevos de staging.
- Las claves de Neon viven en Vercel, marcadas como sensibles. No se guardan en el repositorio ni en el computador.
- Las migraciones se aplican solas antes de cada build (`web/scripts/migrate.mjs`): en los despliegues de la rama `staging` sobre `lanuit-staging`, y en los de producción sobre `lanuit-prod`. En otras ramas y en el computador no corren.

## Variables de entorno (en Vercel, por ambiente)

| Variable | Para qué |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Base de datos Neon. Las crea la integración. |
| `BLOB_STORE_ID` | Almacenamiento de fotos y PDF (Vercel Blob). Lo crea la integración. |
| `AUTH_SECRET` | Clave de 32 caracteres o más para cifrar la sesión y firmar permisos internos. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Cliente OAuth de Google Cloud para entrar con Google. |
| `ADMIN_EMAILS` | Correos de Google que pueden entrar, separados por comas. |

Sin las cuatro últimas, staging y el computador quedan abiertos (staging ya pide sesión de Vercel) y producción queda cerrada.

## Qué es público

Solo el link del cliente (`/b/[slug]`) y su PDF, y únicamente la última versión publicada. Todo lo demás pide sesión de administrador.

## Trabajar en el computador

```
cd web
npm install
npm run dev
```

Luego abrir http://localhost:3000. Sin claves de Neon, las pantallas dicen que no pudieron cargar la información: es lo esperado.

Comandos útiles:

- `npm run typecheck` y `npm run lint` — revisar el código.
- `npm run db:generate` — crear una migración después de cambiar `web/src/lib/db/schema.ts`.
- `node herramientas/ver-prototipo.mjs` — ver solo el prototipo en http://localhost:4173.

Para generar PDF en el computador se usa el Chrome instalado; si está en otra ruta, definir `CHROME_PATH`.

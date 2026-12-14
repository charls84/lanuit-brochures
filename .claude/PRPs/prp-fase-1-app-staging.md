# PRP-001: Fase 1 de la aplicación real — plantilla con 5 modelos reales en staging

> **Estado**: EN CURSO (aprobado el 14 dic 2026 con las recomendaciones; etapas 1, 2, 4, 5 y 6 hechas; etapa 3 lista salvo las fotos de Sofía; falta la 7, validación con fotos reales)
>
> **Etapas 5 y 6:** link `/b/[slug]` (una página por pantalla en celular con scroll-snap, columna en computador, Open Graph con la portada) y PDF en `/api/brochures/[slug]/pdf` (Chromium 158 + puppeteer-core 26 imprime `/print/[slug]`; PDF y portada se guardan en Blob y se reutilizan mientras no cambien brochure, fichas ni datos de La Nuit; `?regenerar=1` fuerza uno nuevo). Verificado en staging: PDF de 9 páginas, 136 KB, Playfair + Source Serif + Jost incrustadas, 6,6 s la primera vez y 1,5 s reutilizado; vista previa de 23 KB.
>
> **Pendientes antes de producción:** (1) el PDF entra a la app protegida reenviando la cookie de Vercel de quien lo pide; en producción el link es público y esto no hará falta, pero `?regenerar=1` debe quedar solo para Sofía cuando exista el inicio de sesión. (2) En celular el texto de las fichas queda en ~8 px (la página A4 completa cabe en la pantalla); se lee ampliando con los dedos. Decidir si se agrega una versión de lectura para celular.
>
> **Etapa 4:** plantilla Galería en `web/src/features/brochure/` (CSS del prototipo, componentes por página, `buildPages` calcula numeración e índice) y vista de impresión A4 en `/print/[slug]`. Verificada en staging: 9 páginas, índice 4–8, Playfair Display + Source Serif 4 + Jost cargadas, fecha de corte y marcas desde los datos.
>
> **Etapa 3 (cambio frente al plan):** como el almacenamiento no tiene token de escritura, la carga no es un script local sino una pantalla en staging: `/fichas` (botón "Cargar los 5 modelos", idempotente) y `/fichas/[id]` (subida directa al almacenamiento con permiso firmado, hasta 30 MB; el servidor lee medidas y crea la versión para el PDF y la del link). Probado de punta a punta con la foto de Invisible, que mide 356 × 597 px y queda marcada como pequeña.
> **Fecha**: 2026-12-14

> **Decisiones tomadas al aprobar:** fotos originales pedidas a Sofía; los 5 modelos propuestos; Vercel Blob por ambiente; solo Galería + Clásica La Nuit; la app vive en `web/` (Root Directory `web`, no la raíz), así un push a `main` falla en el build en vez de publicar `docs/`. Las migraciones se aplican en el build de Vercel solo en Preview (`web/scripts/migrate.mjs`), así no hace falta copiar claves de Neon al computador.
> **Proyecto**: Brochures La Nuit (DOUX.WORK)

---

## Objetivo

Una aplicación Next.js publicada en staging (rama `staging`, base `lanuit-staging`) que arma un brochure real de apliques con 5 modelos guardados en la base de datos, y lo entrega como link (una página por pantalla) y como PDF A4 descargable, con el diseño Galería de La Nuit.

## Por Qué

| Problema | Solución |
|----------|----------|
| El prototipo usa datos de muestra y fotos de relleno: no prueba que el diseño se sostenga con material real ni que el PDF salga bien | Plantilla real alimentada desde Neon con 5 modelos y fotos reales |
| El riesgo técnico más alto del proyecto es el PDF (peso, tipografías, fidelidad frente al Canva) y no se ha probado | Fase 1 genera el PDF de verdad y lo mide contra el brochure de noviembre |
| El brochure de noviembre tiene errores de índice (18 de 21 modelos listados, números de página corridos) | Índice y numeración generados desde los datos |
| El PDF actual pesa 19 MB para 25 páginas, pesado para WhatsApp | Imágenes redimensionadas a la medida de cada recuadro (§8c del plan) |

**Valor de negocio**: valida con material real la pieza que más pesa en la meta de Sofía (actualizar el brochure en ~1 hora en vez de 4 horas a medio día) antes de construir fichas, armado y aprobación encima. Si el diseño o el PDF no convencen, se corrige aquí y no en la fase 4.

## Qué

### Criterios de Éxito

- [ ] La URL de staging (`lanuit-brochures-git-staging-carlos-1645s-projects.vercel.app`) sirve la aplicación Next.js; el brochure de muestra se lee desde `lanuit-staging`, no desde datos escritos en el código.
- [ ] El brochure tiene 9 páginas: portada, introducción con logos de las marcas presentes, índice, 5 páginas de modelo y contraportada.
- [ ] Entre los 5 modelos hay al menos 2 con foto vertical (foto a la derecha) y 2 con foto horizontal (foto arriba), y al menos 1 con foto de producto sin fondo. La disposición sale sola de la forma de la foto.
- [ ] El índice lista los 5 modelos con el número de página correcto, calculado desde los datos.
- [ ] El PDF A4 se descarga desde el link, conserva las tipografías de Clásica La Nuit (Playfair Display + Source Serif 4) y pesa 3 MB o menos.
- [ ] En celular el link muestra una página por pantalla y tiene botón "Descargar PDF".
- [ ] La imagen de vista previa (portada) pesa menos de 300 KB y está en las etiquetas `og:image`.
- [ ] Producción no cambia: `lanuit-brochures.vercel.app` sigue mostrando el prototipo y `lanuit-prod` sigue sin tablas.
- [ ] `npm run typecheck` y `npm run build` pasan.
- [ ] Carlos compara el PDF lado a lado con el brochure de noviembre y lo aprueba (o deja la lista de ajustes).

### Comportamiento Esperado

1. Carlos abre la URL de staging (inicia sesión en Vercel, porque las vistas previas están protegidas).
2. La página de inicio muestra el brochure de muestra "Stock Apliques · Diciembre 2026" con dos accesos: "Ver brochure" y "Descargar PDF". Incluye un enlace al prototipo para comparar.
3. "Ver brochure" abre `/b/[slug]`: en computador, las páginas en columna a escala; en celular, una página por pantalla. Se ve igual que el PDF.
4. "Descargar PDF" entrega el PDF A4 ya generado y guardado. Si no existe todavía, se genera una vez y se guarda.
5. Los datos (5 fichas, marcas, datos fijos de La Nuit, el brochure y su orden) vienen de `lanuit-staging`. Las fotos vienen del almacenamiento de archivos de staging.

Fuera de esta fase: crear o editar fichas, armar brochures desde la interfaz, plantillas Revista/Nocturna/Color, combinaciones tipográficas distintas de Clásica La Nuit, aprobación de César, inicio de sesión, paso a producción.

---

## Contexto

### Referencias

- `docs/plan-v2.md` — plan de producto vigente. §3 ficha, §4 brochure, §5 link, §8c medidas mínimas de fotos, §8d ambientes.
- `prototype/index.html` — diseño de páginas y CSS de las plantillas (variables `--f-title`, `--f-text`, `--acc`, `--t`), constantes `CFG`, `TF`, `XF`, `COMBOS`, `TPL`, `ACC`, función `pageNums`. Es la fuente a portar, no a reescribir.
- `docs/Catalogos Actuales/LA NUIT STOCK APLIQUES NOVIEMBRE.pdf` — referencia visual para la comparación final (local, fuera del repositorio).
- `docs/Fotos Colecciones/Invisible/Invisible 1.png` — única foto original disponible hoy.
- Vercel: proyecto `lanuit-brochures` (`prj_mOixT6dpn93Q67MpD14NjgzoEQKh`), framework sin definir, Root Directory `prototype/`, Node 26.x, protección con inicio de sesión de Vercel en vistas previas.
- Neon: `lanuit-staging` conectada solo a Preview; `lanuit-prod` solo a Production. Todas las variables son Sensitive.

### Decisiones de arquitectura propuestas

| Tema | Propuesta | Razón |
|---|---|---|
| Framework | Next.js (App Router, última estable) + React + TypeScript en la raíz del repositorio | Pedido por Carlos; Vercel lo sirve sin configuración extra |
| Base de datos | Drizzle ORM + `@neondatabase/serverless` | Esquema en TypeScript, migraciones versionadas en el repositorio, driver pensado para funciones de Vercel |
| Validación | Zod en todos los datos que entran (semilla hoy, formularios en la fase 2) | Una sola definición de "ficha completa" |
| Plantillas | Componentes React por tipo de página (portada, introducción, índice, modelo vertical, modelo horizontal, contraportada) con el CSS del prototipo portado tal cual | El mismo HTML alimenta el link y el PDF; el CSS ya está aprobado |
| Estilos de la plataforma | CSS propio del prototipo (sin Tailwind en esta fase) | La fase 1 casi no tiene interfaz de plataforma; evita mezclar dos sistemas en las plantillas |
| PDF | Chromium sin pantalla en una función de Vercel (`puppeteer-core` + `@sparticuz/chromium`), A4, fondos impresos; el resultado se guarda en el almacenamiento de archivos | Única forma de que el PDF sea idéntico al link con este CSS |
| Imagen de vista previa | Captura de la portada con el mismo Chromium, comprimida a JPEG < 300 KB | Reutiliza el motor del PDF; `next/og` no reproduce este CSS |
| Fotos | Original guardado + derivados: JPEG a la medida del recuadro a 150 ppp para el PDF, WebP para el link | Baja el peso del PDF sin perder calidad de impresión normal |
| Archivos | **Por decidir (ver abajo):** Vercel Blob con un almacén por ambiente, o el almacenamiento de objetos de Neon que ya entrega variables `AWS_*` por ambiente | Las fotos del cliente no van al repositorio |
| Acceso | Sin inicio de sesión propio en esta fase; staging ya pide sesión de Vercel | La autenticación de Sofía y César sigue por decidir (fase 4) |

### Arquitectura Propuesta (Feature-First)

```
/                                  raíz del repositorio = app Next.js
├── src/
│   ├── app/
│   │   ├── page.tsx               inicio: brochure de muestra + enlace al prototipo
│   │   ├── b/[slug]/page.tsx      link del brochure
│   │   ├── print/[id]/page.tsx    vista solo para el motor de PDF
│   │   └── api/brochures/[id]/pdf/route.ts
│   ├── features/
│   │   ├── brochure-template/     páginas, CSS de plantillas, tipografías, numeración e índice
│   │   ├── viewer/                visor del link (una página por pantalla, descarga)
│   │   └── pdf/                   generación de PDF e imagen de vista previa
│   ├── lib/
│   │   ├── db/                    esquema Drizzle, cliente Neon, consultas
│   │   └── storage/               subida y lectura de archivos
│   └── types/
├── drizzle/                       migraciones generadas
├── scripts/seed-fase-1.ts         carga de los 5 modelos (lee fotos locales, no las sube al repo)
├── public/prototipo/              prototipo actual, servido para comparar
└── docs/                          plan y material local del cliente (excluido del repo)
```

### Modelo de Datos

Se crea completo para el MVP (salvo usuarios y aprobaciones, que llegan en la fase 4) para no rehacer migraciones en las fases 2 y 3. Acceso solo desde el servidor; no hay acceso directo desde el navegador, así que no aplica RLS.

```sql
CREATE TABLE assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('ambiente','dibujo','producto','logo','portada','pdf','preview')),
  url TEXT NOT NULL,                 -- original
  variants JSONB NOT NULL DEFAULT '{}', -- {print: url, screen: url}
  width INT, height INT, bytes INT, mime TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  logo_asset_id UUID REFERENCES assets(id)
);

CREATE TABLE fichas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  variant TEXT,
  brand_id UUID NOT NULL REFERENCES brands(id),
  designer TEXT,
  category TEXT NOT NULL CHECK (category IN ('apliques','piso','mesa','descolgadas')),
  body TEXT NOT NULL DEFAULT '',     -- hasta ~45 palabras (regla en Zod)
  ambient_asset_id UUID REFERENCES assets(id),
  ambient_framing JSONB NOT NULL DEFAULT '{"x":50,"y":50,"zoom":1}',
  dimension_asset_id UUID REFERENCES assets(id),
  product_asset_id UUID REFERENCES assets(id),
  inventory_codes TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- La orientación (vertical/horizontal) se calcula de width/height del asset de ambiente; no se guarda aparte.

CREATE TABLE settings (               -- fila única: datos fijos de La Nuit
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  intro_title TEXT, intro_text TEXT, tagline TEXT,
  web TEXT, whatsapp TEXT, instagram TEXT, availability_note TEXT,
  logo_asset_id UUID REFERENCES assets(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE brochures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('mensual','demanda')),
  category TEXT NOT NULL,
  client_name TEXT,
  period DATE NOT NULL,              -- primer día del mes
  status TEXT NOT NULL DEFAULT 'borrador'
    CHECK (status IN ('borrador','en_revision','aprobado','publicado')),
  template TEXT NOT NULL DEFAULT 'galeria',
  accent TEXT NOT NULL DEFAULT 'dorado',
  title_font TEXT NOT NULL DEFAULT 'Playfair Display',
  text_font TEXT NOT NULL DEFAULT 'Source Serif 4',
  show_kicker BOOLEAN NOT NULL DEFAULT FALSE,
  show_designer BOOLEAN NOT NULL DEFAULT FALSE,
  quote_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  quote_text TEXT, quote_author TEXT,
  stock_cutoff DATE,
  cover_asset_id UUID REFERENCES assets(id), cover_framing JSONB,
  intro_asset_id UUID REFERENCES assets(id), intro_framing JSONB,
  index_asset_id UUID REFERENCES assets(id), index_framing JSONB,
  settings_snapshot JSONB,           -- copia de settings al publicar
  pdf_asset_id UUID REFERENCES assets(id),
  preview_asset_id UUID REFERENCES assets(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE TABLE brochure_items (
  brochure_id UUID NOT NULL REFERENCES brochures(id) ON DELETE CASCADE,
  ficha_id UUID NOT NULL REFERENCES fichas(id),
  position INT NOT NULL,
  featured BOOLEAN NOT NULL DEFAULT FALSE,     -- página completa antes de la ficha
  coming_soon BOOLEAN NOT NULL DEFAULT FALSE,  -- "Llega pronto", por brochure
  PRIMARY KEY (brochure_id, ficha_id),
  UNIQUE (brochure_id, position)
);
```

### Los 5 modelos propuestos

Del brochure de noviembre, para cubrir los casos del diseño:

| Modelo | Marca | Foto | Producto sin fondo | Diseñador |
|---|---|---|---|---|
| Invisible | LedsC4 | Vertical | No | Francesc Vilaró |
| Tolomeo | Artemide | Vertical | No | De Lucchi y Fassina |
| Impulse | Modular | Vertical | No | Maarten De Ceulaer |
| Cabildo | Artemide | Horizontal | No | — |
| Gamma | LedsC4 | Horizontal | Sí | — |

Tres marcas en la introducción. La orientación y la foto de producto se confirman con las fotos reales.

---

## Blueprint (Assembly Line)

> Solo fases. Las subtareas se generan al entrar a cada fase con `/bucle-agentico` (mapear contexto, generar subtareas, ejecutar).

### Fase 1: Base de la aplicación en staging
**Objetivo**: App Next.js en la raíz del repositorio, en la rama `staging`, desplegada en la vista previa de Vercel, con el prototipo todavía accesible en `/prototipo`. Proyecto de Vercel apuntando a la raíz con framework Next.js.
**Validación**: la URL de staging responde con la página de inicio de la app; `/prototipo` muestra el prototipo; producción sigue sirviendo el despliegue actual del prototipo.

### Fase 2: Base de datos en `lanuit-staging`
**Objetivo**: Esquema Drizzle del modelo de datos, migración aplicada solo en staging, consultas tipadas y validación Zod de ficha y brochure.
**Validación**: las tablas existen en `lanuit-staging`; `lanuit-prod` sigue vacía; una consulta desde la app desplegada en staging responde.

### Fase 3: Archivos y carga de los 5 modelos
**Objetivo**: Almacenamiento de archivos de staging conectado; script de semilla que redimensiona las fotos (derivados para PDF y link), las sube y crea marcas, datos fijos de La Nuit, las 5 fichas y el brochure de muestra.
**Validación**: el script corre dos veces sin duplicar datos; las 5 fichas cumplen la regla de ficha completa; ninguna foto del cliente queda en el repositorio.

### Fase 4: Plantilla Galería
**Objetivo**: Las seis páginas (portada, introducción, índice, modelo vertical, modelo horizontal, contraportada) como componentes React con el CSS del prototipo, tipografía Clásica La Nuit, índice y numeración calculados, "Stock al [fecha]" y nota de disponibilidad.
**Validación**: la vista de impresión muestra las 9 páginas a tamaño A4 con datos reales; la disposición cambia sola según la forma de la foto.

### Fase 5: Link del brochure
**Objetivo**: `/b/[slug]` con una página por pantalla en celular, páginas a escala en computador, botón de descarga y etiquetas de vista previa.
**Validación**: captura en 375 px y en escritorio; `og:image` presente.

### Fase 6: PDF e imagen de vista previa
**Objetivo**: Generación del PDF A4 con Chromium en una función de Vercel, guardado en archivos y servido desde el link; captura de la portada comprimida como imagen de vista previa.
**Validación**: el PDF descargado tiene 9 páginas, las tipografías correctas y pesa 3 MB o menos; la vista previa pesa menos de 300 KB.

### Fase 7: Validación Final
**Objetivo**: Sistema funcionando de punta a punta en staging y comparado con el brochure de noviembre.
**Validación**:
- [ ] `npm run typecheck` pasa
- [ ] `npm run build` exitoso
- [ ] Capturas con Playwright del link en celular y escritorio
- [ ] Comparación lado a lado con el PDF de noviembre, revisada por Carlos
- [ ] Criterios de éxito cumplidos
- [ ] `docs/plan-v2.md` y `README.md` actualizados (stack Neon en vez de Supabase, cómo correr la app)

---

## Aprendizajes (Self-Annealing)

> Esta sección crece con cada error encontrado durante la implementación.

- **Next.js 16.5 con Cache Components activado** (lo trae `create-next-app`): ya no existe `export const dynamic`; toda lectura de la base de datos va dentro de `<Suspense>` y llama a `connection()` antes de consultar. Leer `web/node_modules/next/dist/docs/` antes de escribir código (lo pide `web/AGENTS.md`).
- **npm 11 bloquea scripts de instalación** (aviso `allow-scripts` de esbuild). `drizzle-kit generate` funciona igual porque el binario de esbuild llega por `@esbuild/win32-x64`.
- **ESLint de Next prohíbe `require()`** también en scripts sueltos: usar `.mjs` con `import`.
- **Una página que revisa `process.env` antes de leer datos puede quedar estática** en el build local (sin claves). Llamar `connection()` primero.
- **Vercel Blob con autenticación del despliegue (sin token):** la subida desde el navegador usa `uploadPresigned` + `handleUploadPresigned` con `issueSignedToken`, no `upload` + `handleUpload` (que piden token). No se usa `onUploadCompleted` porque el aviso de Vercel no puede entrar a staging protegido: el navegador avisa al servidor con una acción después de subir.

---

## Gotchas

- [ ] **Root Directory es de todo el proyecto, no por rama.** Pasarlo de `prototype/` a la raíz afecta también a `main`. Producción conserva su despliegue actual hasta el próximo push a `main`; un push a `main` antes de fusionar `staging` fallaría el build (y no reemplazaría producción, pero ensucia). No hacer push a `main` en esta fase.
- [ ] **Las variables de Neon son Sensitive:** `vercel env pull` no trae sus valores. Para correr migraciones y la semilla desde el computador, la cadena de conexión de staging se copia desde la consola de Neon a `.env.local` (excluido del repo). Nunca usar la de producción.
- [ ] **La protección de Vercel bloquea al propio servidor:** si Chromium abre la URL de staging para imprimir, recibe la pantalla de inicio de sesión. Opciones: renderizar el HTML en el servidor y pasarlo con `setContent`, o activar "Protection Bypass for Automation" (cambio de configuración del proyecto, requiere permiso de Carlos).
- [ ] **WhatsApp no puede leer la vista previa en staging** porque pide inicio de sesión. En esta fase solo se verifican etiquetas y peso de la imagen; la prueba real de WhatsApp queda para producción o un enlace con bypass.
- [ ] **Límites de funciones en Hobby** (duración máxima, memoria, tamaño del paquete de 250 MB): verificar en la documentación vigente antes de la fase 6. Chromium cabe, pero el arranque en frío tarda segundos; por eso el PDF se genera una vez y se guarda, no en cada descarga.
- [ ] **Chromium local vs Vercel:** `@sparticuz/chromium` solo corre en Linux. En Windows se usa un Chromium local para desarrollo.
- [ ] **Tipografías en el PDF:** esperar `document.fonts.ready` antes de imprimir; si no, el PDF sale con tipografías de respaldo.
- [ ] **Peso del PDF:** Chromium puede recodificar imágenes. Usar JPEG a la medida del recuadro para la vista de impresión y medir el resultado.
- [ ] **Versión de Node:** el proyecto de Vercel está en 26.x y el computador en 24.19. Alinear (fijar `engines` o la versión del proyecto) y confirmar compatibilidad de `@sparticuz/chromium`.
- [ ] **Git:** sin `gh`; push con `git -c credential.helper=manager push`. El autor del commit debe ser `carlos@doux.work` para que Vercel Hobby despliegue.
- [ ] **Fotos reales:** hoy solo existe la de Invisible. Sin originales de los otros 4 modelos, la fase 3 queda bloqueada o usa fotos extraídas del PDF de noviembre (no probado: no hay herramientas de imágenes de PDF instaladas, y los dibujos de dimensiones pueden ser vectoriales).

## Anti-Patrones

- NO reescribir el diseño desde cero: portar el CSS y la lógica del prototipo.
- NO conectar nada a `lanuit-prod` ni hacer push a `main` en esta fase.
- NO subir fotos, logos ni PDF del cliente al repositorio.
- NO generar el PDF en cada descarga.
- NO guardar la orientación de la foto a mano: se calcula de sus medidas.
- NO ignorar errores de TypeScript ni saltarse la validación Zod.
- NO escribir valores fijos de La Nuit en el código: vienen de `settings`.

---

## Decisiones abiertas antes de aprobar

1. **Fotos de los 5 modelos:** pedir los originales a Sofía (recomendado) o intentar extraerlas del PDF de noviembre como reemplazo temporal.
2. **Almacenamiento de archivos:** Vercel Blob con un almacén por ambiente (recomendado: SDK simple y conocido; crear los almacenes es una acción en la cuenta) o el almacenamiento de objetos de Neon, que ya está aprovisionado por ambiente pero no lo hemos probado.
3. **Alcance de diseño:** solo Galería + Clásica La Nuit en esta fase (recomendado), con las otras plantillas y tipografías en la fase de armado.
4. **Los 5 modelos:** confirmar la lista propuesta.
5. **Cambio de Root Directory** del proyecto de Vercel a la raíz: confirmar.

---

*PRP pendiente de aprobación. No se ha modificado código.*

# Brochures La Nuit — Plan v2 (MVP)

Fecha: 25 nov 2026 · Reemplaza a `plan-v1.md` (que asumía conexión directa al inventario).
Estado: decisiones de producto cerradas con Carlos. Hay un **prototipo clicable con datos de muestra** en `prototype/index.html` (se abre con `node prototype/server.js`, puerto 4173). El producto real no se ha empezado a construir.

## 1. Qué construimos

Un generador de **brochures para clientes** con el diseño actual de La Nuit. Sofía carga los ingredientes de cada modelo una sola vez, elige qué modelos van, y la plataforma arma el brochure en PDF y en un link.

"Catálogo" en este proyecto significa brochure editorial (ver `docs/Catalogos Actuales/`), no base de datos de productos ni tienda.

## 2. Decisiones cerradas

| Tema | Decisión |
|---|---|
| Camino | Construir a la medida (ninguna plataforma lista cubre el caso) |
| Cómo se crea una página | **Opción A:** Sofía carga ingredientes y la plataforma diseña la página. No se suben páginas hechas en Canva |
| Motor de diseño | Plantillas propias (HTML a PDF). Canva y su API quedan descartados como motor |
| Alcance de productos | Pestaña INV LA NUIT, solo FUNCIONALIDAD = DECORATIVA |
| Organización | Por tipo: apliques, piso, mesa, descolgadas. La categoría viene de la marca, no de la columna USO |
| Qué entra en cada brochure | Lo elige Sofía a mano. Sin conexión al inventario en el MVP |
| Aprobación | César Ortiz aprueba antes de publicar. Recibe una notificación por correo con el link para aprobar |
| Publicación | Después de la aprobación de César, publica Sofía. No se publica solo |
| Salidas | PDF A4 y link al **mismo brochure** en línea (no un sitio con filtros) |
| Brochures por demanda | Los arma Sofía |
| Frecuencia | Mensual o por demanda |

## 3. Ficha de modelo (los ingredientes)

- Nombre del modelo
- Marca (define el logo)
- Diseñador (opcional)
- Categoría
- Texto: hasta ~45 palabras
- Foto de ambiente
- Dibujo de dimensiones (opcional)
- Variante (opcional): aparece junto al nombre, como "Tubs Modular" o "Trip Glass"
- Foto de producto sin fondo (opcional): aparece junto al dibujo de dimensiones
- Diseño de página: **lo define la forma de la foto de ambiente**, no lo elige Sofía.
  - Foto vertical: foto a la derecha, texto y dibujo a la izquierda, logo de la marca bajo la foto a la izquierda.
  - Foto horizontal: foto arriba, nombre y texto abajo a la izquierda, dibujo a la derecha, logo bajo la foto a la derecha.
  - En el brochure de apliques de noviembre: 13 páginas con foto vertical y 8 con foto horizontal. 11 de las 21 llevan foto de producto sin fondo.
- Códigos de referencia del inventario (para la conexión futura)
- Estado: En stock / Llega pronto

Reglas:
- Una ficha incompleta (sin texto o sin foto de ambiente) no puede entrar a un brochure. El dibujo de dimensiones y la foto de producto son opcionales.
- Aviso si dos fichas tienen el mismo texto.
- Cada ficha guarda su propia copia de fotos y texto. No depende de la web de la marca (la página de Flamingo ya no existe en vibia.com).

## 4. Brochure

Estructura fija, igual a la actual:
1. Portada: foto de ambiente, logo, "Stock [tipo] · [Mes, Año]".
2. Introducción + logos de las marcas presentes.
3. Índice: generado solo.
4. Páginas de modelo: numeración generada sola.
5. Contraportada: web, WhatsApp, Instagram.

Añadidos tras el estudio:
- "Stock al [fecha]" y nota "sujeto a disponibilidad".
- Etiqueta "Llega pronto" en los modelos que aplique.
- Imágenes optimizadas (el PDF actual pesa 19 MB para 25 páginas).

Tipografía (decidido 26 nov 2026):
- Se elige **por brochure**, no por ficha. En la ficha hay una simulación para verla con otra tipografía, que no se guarda.
- Cuatro combinaciones listas, todas gratuitas (Google Fonts, licencia abierta): Clásica La Nuit (Playfair Display + Source Serif 4, por defecto), Editorial contemporánea (Instrument Serif + Inter), Alta costura (Bodoni Moda + Jost), Arquitectónica (Jost + Inter).
- Opción "Personalizada": títulos y textos por separado, de una lista curada (6 para títulos, 5 para textos).
- El brochure actual usa Playfair Display, Open Sans, Montserrat, Roboto y Futura LT Pro. Futura es de pago; Jost la reemplaza.

Elementos de revista, todos opcionales por brochure:
- Antetítulo con la marca y el tipo sobre el nombre.
- Crédito del diseñador bajo el nombre.
- Modelo destacado: su foto a página completa antes de la ficha. Se marca por modelo y corre la numeración.
- Página de cita antes de la contraportada, con texto y autor editables.

Flujo: Borrador → Vista previa → En revisión → Aprobado → Publicado.
- Al enviar a revisión, César recibe un correo con el link al brochure.
- Desde ese link aprueba o pide cambios con un comentario. Si pide cambios, el brochure vuelve a borrador y Sofía ve el comentario. ("Pedir cambios" es propuesta nuestra, por confirmar.)
- "Llega pronto" se marca por brochure, no en la ficha, porque cambia cada mes.
Mes siguiente: duplicar el brochure anterior, quitar y agregar modelos, volver a generar.

## 5. Link

- Un link estable por brochure; muestra siempre la última versión aprobada.
- Una página por pantalla en celular.
- Botón para descargar el PDF.
- Portada como imagen de vista previa al compartir por WhatsApp (menos de 300 KB).

## 6. Fuera del MVP

- Conexión con la plataforma de inventario (fecha por definir): ocultar agotados, avisar "en stock sin ficha".
- Ficha asistida: pegar el link de la marca, texto y medidas propuestos por IA, quitar fondo automático.
- Brochures por marca. Líneas estructurales, INV ONE y Outlet.
- Estadísticas de lectura, contraseña, botón de cotizar por WhatsApp por modelo.

## 7. Fases

1. **Plantilla:** replicar el diseño con 5 modelos reales. PDF y link. Comparar lado a lado con el brochure de noviembre.
2. **Fichas:** crear, editar, control de ficha completa. *Hecha en staging el 14 dic 2026:* editor con la página en vivo, encuadre, Ver en grande, aviso de texto repetido, borrar (solo si no está en un brochure) y Marcas con logos.
3. **Armar brochure:** selección, orden, portada, vista previa, duplicar. *Hecha en staging el 14 dic 2026:* crear (mensual o para cliente), elegir fichas completas, ordenar, Llega pronto, Destacar, fotos de portada/introducción/índice (automática, de un modelo o propia) con encuadre, fecha de corte, antetítulo, crédito, cita, vista previa en vivo, duplicar para el mes siguiente y borrar borradores. Completada el mismo día con plantillas Revista/Nocturna/Color, color del mes, tipografías por brochure (4 combinaciones y Personalizada), simulación en la ficha y Ajustes (datos fijos y logo de La Nuit).
4. **Acceso y publicación:** *cambio del 14 dic 2026: se elimina la aprobación de César; Sofía arma, revisa y publica.* Etapas: (1) entrar con Google solo para administradores (Sofía y Carlos) — hecha en staging, falta configurar Google; (2) publicar con versión congelada, Hacer cambios e historial, link estable que solo muestra lo publicado — hecha en staging el 14 dic 2026; (3) paso a producción (link en el dominio de Vercel por ahora).
5. **Carga inicial:** los ~80 modelos de los 4 brochures actuales. *Hecha en staging el 14 dic 2026:* 80 fichas extraídas de los PDF de Canva (herramientas/carga-inicial), paquete en docs/carga-inicial (fuera del repo) e importador en /carga-inicial. En staging: 78 fichas, 7 marcas con logo. Fotos provisionales (comprimidas por Canva). Pendiente: revisión de Sofía (textos cortados, repetidos, marca de Arrangements, Gusto duplicado) y carga en producción.

## 8. Lo que necesitamos de La Nuit

- Los 4 brochures en PDF (hoy solo está el de apliques en `docs/Catalogos Actuales/`).
- Fotos de ambiente y dibujos de dimensiones originales, o una copia de los Canva para extraerlos.
- Logos de las marcas y de La Nuit en buena resolución.
- Nombres de las tipografías usadas en Canva.
- Lista final de categorías y forma de escribir los nombres.
- Confirmar con cada marca el permiso de uso de sus imágenes.

## 8b. Aspecto de la plataforma (26 nov 2026)

- Colores tomados de lanuit.net.co: negro #171717, blanco y dorado #d3b767. Barra superior negra con la marca en dorado; botones principales en negro.
- El dorado no se usa como texto sobre blanco porque no tiene contraste suficiente. Los estados (completa, falta algo, en revisión) conservan sus colores propios.
- Tipografía de la plataforma: Inter, la más usada en productos SaaS (Linear, Notion, Figma web). Se descartó Geist por reportes de mala lectura en tamaños pequeños en Windows.
- El sitio de La Nuit usa Lato y Barlow, y lista como marcas Artemide, Black, Leds C4, Flos, Vibia y Modular.

## 8c. Medidas mínimas de las fotos (26 nov 2026)

Salen del tamaño real de cada recuadro en una página A4 a 150 puntos por pulgada, que alcanza para pantalla y para una impresión normal. Para imprenta (300 puntos por pulgada) serían el doble.

| Uso | Foto vertical | Foto horizontal |
|---|---|---|
| Ficha en Galería, Nocturna y Color | 430 × 700 px | 1000 × 500 px |
| Ficha en Revista | 600 × 1760 px | 1250 × 820 px |
| Modelo destacado (página completa) | 1250 × 1760 px | 1250 × 1760 px |
| Portada en Galería y Nocturna | 1250 × 1760 px | |
| Portada en Revista | 1250 × 1110 px | |
| Portada en Color | 1250 × 950 px | |
| Introducción | 410 × 650 px | |
| Índice | 430 × 800 px | |

En el prototipo:
- La ficha muestra estas medidas antes de subir la foto. Después compara la foto real y marca "Sirve" o "Pequeña" por plantilla, con un aviso que dice qué medida necesita.
- El aviso tiene en cuenta el acercamiento del encuadre, y también indica cuando la foto se recorta más del 40 %.
- En la tarjeta Diseño hay dos avisos más: fotos pequeñas para la plantilla elegida (con los nombres de los modelos) y foto pequeña en portada, introducción o índice.
- Decidido el 26 nov 2026: los avisos solo informan. Una foto pequeña no impide enviar a revisión ni publicar.

## 8d. Ambientes y base de datos (14 dic 2026)

- Plan de Vercel: **Hobby** (decisión de Carlos). Riesgo aceptado: las condiciones de Vercel reservan Hobby para uso personal y no comercial. Revisar antes de salir a producción con La Nuit.
- Un proyecto en Vercel y dos bases de datos Neon creadas desde el Marketplace de Vercel, en AWS US East 1 (misma región que las funciones, `iad1`):

| Ambiente | Rama | Base de datos | Ambiente de Vercel |
|---|---|---|---|
| Producción | `main` | `lanuit-prod` | Production |
| Staging | `staging` | `lanuit-staging` | Preview |

- En Hobby no hay ambientes propios: staging es la vista previa de la rama `staging`. Toda vista previa (cualquier rama distinta de `main`) usa la base de staging.
- La opción de Neon de crear una rama de base de datos por cada vista previa debe quedar apagada: si se activa, reemplaza la conexión de staging en cada despliegue.
- Repositorio: `charls84/lanuit-brochures` (GitHub, privado), ramas `main` y `staging`. Creado el 14 dic 2026.
  - En Hobby el repositorio tiene que estar en la cuenta personal: Vercel no despliega repositorios privados de organizaciones (como `doux-work`) en ese plan, y solo despliega commits cuyo autor sea el dueño de la cuenta de Vercel.
  - El material del cliente (`docs/Catalogos Actuales/`, `docs/Fotos Colecciones/`) no se sube al repositorio.
- Proyecto en Vercel: `lanuit-brochures`, cuenta `carlos-1645s-projects`, publicando la carpeta `prototype/` mientras no exista la aplicación.
- Bases de datos Neon creadas el 14 dic 2026 desde Vercel, plan gratuito, región Washington, D.C. (`iad1`):
  - `lanuit-prod` → conectada solo a Production.
  - `lanuit-staging` → conectada solo a Preview.
  - Creación automática de ramas por despliegue: apagada en las dos.
  - Managed Better Auth y Realtime: apagados. La autenticación de Sofía y César está por decidir.
  - Todas las variables quedaron como Sensitive. Verificado por el origen de cada variable, sin leer valores.
  - La integración también entrega variables `AWS_*` (almacenamiento de objetos de Neon) y `NEON_AI_GATEWAY_*`. No se usan todavía.
- Aplicación real iniciada el 14 dic 2026 en la rama `staging`, carpeta `web/` (Next.js 16, Drizzle, Neon). Vercel publica `web/` como Next.js en Node 24. Las 6 tablas del MVP se crean en `lanuit-staging` en cada despliegue de staging; `lanuit-prod` sigue sin tablas. Plan de la fase: `.claude/PRPs/prp-fase-1-app-staging.md`.
- Almacenamiento de archivos de staging creado el 14 dic 2026: Vercel Blob `lanuit-staging-archivos`, región `iad1`, acceso público (las imágenes terminan en un brochure público y WhatsApp necesita leer la vista previa; las direcciones llevan un sufijo aleatorio). Conectado solo a Preview, con `BLOB_STORE_ID` y `BLOB_WEBHOOK_PUBLIC_KEY` sensibles. Sin token de escritura de larga duración: la aplicación se autentica con Vercel. Consecuencia: las fotos se suben desde la aplicación desplegada, no desde el computador.
- Pendiente: las fotos originales de los 5 modelos; el almacén de producción se crea al pasar a producción.

## 9. Pendiente por definir

- Fotos de portada, introducción e índice: resuelto en el prototipo. Para cada una, Sofía elige entre las fotos de los modelos del brochure o sube otra. La contraportada usa la foto de la portada. Si no elige, se toman las fotos del primer, segundo y tercer modelo.
- Encuadre de las fotos: resuelto en el prototipo. Tres controles (mover a los lados, mover arriba o abajo, acercar) y "Centrar foto". El encuadre de la ficha aplica en todas las páginas donde aparece la foto; portada, introducción e índice pueden tener un encuadre propio.
- Plantillas de brochure: aprobadas el 26 nov 2026 y construidas en el prototipo.
  - Galería (la actual, por defecto), Revista (fotos hasta el borde, número de página grande), Nocturna (fondo oscuro), Color (un bloque del color del mes en cada página).
  - Color del mes: dorado, terracota, verde salvia, azul noche, borgoña o arena.
  - Se eligen por brochure en la tarjeta Diseño. Cada plantilla trae una tipografía sugerida que se puede cambiar. Al duplicar un brochure se conservan plantilla y color.
  - Por validar con material real: dibujos de dimensiones sobre fondo oscuro o de color, y fotos claras bajo el número de página en Revista.
- Logos de las marcas: resuelto en el prototipo. Sección Ajustes → Marcas: agregar marca, subir o quitar logo, borrar una marca sin fichas. Sin logo, va el nombre escrito.
- Datos fijos de La Nuit: resuelto en el prototipo. Sección Ajustes: título y texto de introducción, lema, sitio web, WhatsApp, Instagram, nota de disponibilidad y logo de La Nuit, con vista previa.
  - Regla: los cambios aplican a borradores y brochures nuevos. Un brochure publicado guarda los datos con los que se publicó y no cambia.
  - La fecha de corte del stock se edita en cada brochure (tarjeta Diseño), porque cambia cada mes.
  - Por validar con logos reales: que se vean bien sobre fondo oscuro (Nocturna) y sobre foto (Revista). Lo ideal son logos con fondo transparente.
- Lectura en celular: en una página A4 el texto queda cerca de 8 px.
- Usuarios y acceso: quién entra además de Sofía, y con qué permisos.

- Aprobación: ¿el link del correo abre directo o pide iniciar sesión? Correo de César por confirmar.
- Marcas: confirmar con Sofía que el logo "M" es Modular (no Marset).

- Precio y fechas del proyecto.
- Stack técnico. Propuesta: Next.js en Vercel, Supabase para fichas, imágenes y usuarios.
- Quién separa texto e imágenes de los ~80 modelos actuales. El texto se puede extraer de los PDF de forma automática; las imágenes necesitan los archivos originales.
- KPI a medir con el primer brochure real: tiempo de actualización mensual (meta de Sofía: 1 hora).

## 10. Revisión general (14 dic 2026)

Revisión de configuración, visualización y código (con una auditoría independiente). Corregido en staging:

- Índice paginado (16 filas por página): antes se recortaba con más de 19 modelos.
- Plantillas oscuras: dibujo y foto de producto sobre tarjeta clara. Cierra el pendiente "dibujos sobre fondo oscuro o de color".
- Cambios sin guardar: se compara como guarda el servidor; aviso al navegar dentro de la aplicación.
- Seguridad: redirección al entrar, cierre de sesión solo desde la propia app, cabeceras básicas, acciones con sesión vencida, links de clientes con final al azar.
- Migraciones: solo la rama `staging` y producción (antes: cualquier rama de prueba, y nunca producción).
- PDF público: el cliente nunca lanza la generación; mensajes en página.
- Uso: inicio con el estado real, buscador y filtros de fichas, aviso de foto pequeña, menú con sección activa, contador de página en el link, armado que muestra la versión publicada.

Pendiente:

- Prototipo público de producción: retirado el 14 dic 2026. Se borró en Vercel el despliegue de producción que lo servía (rama `main`, commit 6c1c388); `lanuit-brochures.vercel.app` responde "no encontrado" hasta que se publique la aplicación real. Los dos despliegues anteriores del prototipo siguen existiendo, protegidos con la sesión de Vercel. El prototipo sigue en el repositorio y en staging (`/prototipo`). Antes se probó pausar el proyecto y se revirtió: la pausa también bloquea los despliegues de staging.
- Configurar el inicio de sesión con Google antes de producción.
- Menores: el PDF del borrador puede quedar viejo si se guarda una ficha durante los segundos en que se genera; Ajustes y la lista de brochures hacen varias consultas por brochure (se nota con decenas de brochures).

## 11. Biblioteca de fotos (14 dic 2026)

- Sección **Biblioteca**: fotos para portada, contraportada, introducción e índice, subidas una vez y disponibles para cualquier brochure. Cada foto muestra sus medidas y para qué página alcanza (página completa ≥ 1250 × 1760; portada en Revista ≥ 1240 × 1100 y en Color ≥ 1240 × 950; introducción e índice ≥ 430 × 800). Avisa, no bloquea. Nombre, filtros, búsqueda, vista como portada en las cuatro plantillas y "Se usa en". No se puede quitar una foto que un brochure usa; quitarla no borra el archivo, así que las versiones publicadas no se dañan.
- **Contraportada con foto propia**; si no se elige, repite la portada (como antes). Las versiones publicadas antes de este cambio siguen igual.
- En el armado, el selector muestra las fotos de los modelos y la biblioteca, ordenada por las que alcanzan para esa página y plantilla. "Subir otra foto" la guarda en la biblioteca.
- Cargadas las 4 portadas de Canva como provisionales (apliques, piso, mesa, descolgadas). Todas quedan pequeñas para página completa (la mayor mide 1200 × 1500); se reemplazan cuando lleguen las originales.

## 12. Inicio estilo kiosco (15 dic 2026)

- El inicio muestra en grande el último brochure trabajado que tenga modelos (inclinación al pasar el mouse; Hojear, Editar, Copiar link, Descargar PDF) y debajo dos estanterías, Publicados y En borrador, con las portadas reales. El resumen de fichas queda en una franja abajo.
- Hojear: lector de a dos páginas (una en el celular) con giro de página; flechas, teclado, deslizar y saltos desde el índice. Sin animación si el equipo pide reducir movimiento.
- Solo interno: los clientes siguen viendo únicamente su link `/b/...`.

## 13. Logo oficial (15 dic 2026)

- Logo redibujado en vector a partir de los archivos del cliente (versión para fondo claro y para fondo oscuro) y comparado con el original. Vive en `web/src/lib/marca/logo.ts`; copias sueltas en `docs/marca/`.
- Brochures: dorado para fondo oscuro sobre fotos (Galería, Nocturna y todas las contraportadas), dorado para fondo claro en la portada de Revista, un solo color en la portada de Color y en los pies de página. La foto lleva una sombra suave detrás del logo.
- El lema viene dentro del logo. Si en Ajustes se escribe otro lema, la portada muestra solo las letras y el lema nuevo debajo. En Ajustes se puede subir otro logo y volver al oficial.
- Plataforma: barra superior, entrar, mensajes de error, link de clientes y mensajes del PDF. Ícono de la pestaña con las letras L y N del logo (confirmado por Carlos el 15 dic 2026).

## 14. Flujo para crear un brochure (15 dic 2026)

Se recorrió el flujo completo en staging y se rehízo el armado.

- **Cuatro pasos:** Modelos, Diseño, Fotos y textos, Revisar y publicar. Se puede ir a cualquiera en cualquier orden. La vista previa va al lado y salta a la página que se está cambiando; en el celular se abre con un botón fijo.
- **Guardado automático** (0,7 s después del último cambio y al salir por cualquier camino). Si el brochure cambió en otra pestaña, avisa y no lo pisa. Una ficha incompleta no impide guardar; impide publicar.
- **Modelos:** buscador, agregar todos, orden arrastrando o con las flechas del teclado. Al quitar un modelo, las páginas que usaban su foto vuelven a la automática y se puede deshacer.
- **Revisión antes de publicar:** lo que falta impide publicar; los avisos (fotos pequeñas, foto de un modelo que no está, cita vacía, sin fecha de corte) no. Cada punto lleva a donde se corrige.
- **Acciones nuevas:** descartar cambios (vuelve a la versión publicada), retirar (el link dice "no disponible" y el PDF responde 404; se puede publicar otra vez o borrar), corregir cliente o mes, duplicar brochures de cliente.
- **Link al corregir datos:** si el brochure ya se publicó alguna vez, el link se conserva; si no, se ajusta al dato nuevo.
- **Al crear o duplicar** se avisa si ya hay uno del mismo tipo (o cliente) y mes.
- Migración 0003: `brochures.retired_at`.
- Código: `web/src/features/brochures/builder.tsx` y `web/src/features/brochures/armado/`.

## 15. Textos, biblioteca por página y filtros (15 dic 2026)

- **Textos por brochure:** en el paso Fotos y textos hay una pestaña por página (Portada, Introducción, Índice, Contraportada y Cita) con su foto y sus textos. Parten de los predeterminados; lo que se cambia aplica solo a ese brochure y se puede volver al predeterminado. Vacío no se muestra, salvo los títulos, que vuelven al predeterminado. Frase de cierre nueva y opcional en la contraportada.
- **Largos:** cada texto avisa cuando pasa de lo que cabe, medido en las cuatro plantillas (por ejemplo, título de introducción 50 letras y texto 250).
- **Predeterminados en Ajustes:** títulos de portada e índice por tipo de brochure, con `{cliente}` para los de cliente. Al cambiarlos, cambian los borradores que no ajustaron ese texto; lo publicado no cambia.
- **Al duplicar o corregir datos** pasan los textos ajustados, menos la línea del mes si cambia el mes, y menos los que nombren a un cliente que ya no es.
- **Nombre del brochure** en listas, link y PDF: el título de su portada.
- **Biblioteca por página:** cada foto se clasifica para una o varias páginas. Las que se suben desde el armado quedan clasificadas solas. Al elegir foto aparecen primero las de esa página.
- **Filtros** que se combinan y muestran cantidades: marca, tipo y estado en Fichas y Modelos; estado, tipo, mes y texto (cliente, título o modelo) en Brochures. En Fichas quedan en la dirección.
- Migración 0004. Código: `web/src/features/brochure/texts.ts`.

## 16. Textos de la plataforma y opciones del mismo mes (15 dic 2026)

- **Textos:** se quitó de las pantallas toda referencia técnica o interna (Canva, staging, Vercel, base de datos, modelos de muestra, avisos para más adelante). Si falla la conexión, la persona ve un mensaje simple y el detalle queda en el registro del servidor. La etiqueta "Versión de pruebas" sale solo fuera de producción.
- **Fuera de la aplicación:** el prototipo pasó a `docs/prototipo/`. Se borró "Cargar los 5 modelos". "Importar fichas" (`/carga-inicial`) ya no tiene botón: se usa una vez, al pasar a producción.
- **Meses:** al crear o duplicar se elige entre el mes actual y los once siguientes (antes eran tres).
- **Opciones del mismo mes:** se pueden tener varios borradores del mismo tipo (o cliente) y mes. Cada uno recibe un nombre interno ("Opción 1", "Opción 2"), que se puede cambiar y que los clientes no ven. Arriba del armado se pasa de una a otra.
- **Elegir una:** se publica la que guste. Si ya hay otra publicada del mismo mes, la revisión lo avisa, porque los dos links funcionarían. Al publicar, se ofrece borrar los borradores que quedaron; nada se borra solo.
- Migración 0005: `brochures.label`.

## 17. Cita con foto y lector interactivo (15 dic 2026)

- **Cita con foto:** la página de la cita puede llevar una foto a página completa detrás del texto (mínimo 1250 × 1760 px, vertical), con un velo para que se lea. Sin foto queda como antes. La Biblioteca tiene la sección Cita.
- **Links reales:** en la contraportada, el sitio web, WhatsApp e Instagram se pueden pulsar en el link del cliente, al hojear y en el PDF. Salen de los textos del brochure; si un dato no se reconoce, queda como texto.
- **Hojear:** una o dos páginas, anterior, siguiente, primera y última, lista de todas las páginas, zoom hasta 400 % (botones, doble clic, Ctrl + rueda o pellizco), lupa, pantalla completa, PDF, copiar link y sitio web. "Preguntar por WhatsApp" abre el chat con el nombre del brochure y del modelo que se está viendo.
- Teclado: flechas, Inicio, Fin, + y −, 0 (ajustar), L (lupa). Escape cierra primero la lupa, la lista o el zoom.
- **Link del cliente:** botones Hojear y WhatsApp. El lector se descarga solo si se usa.
- Migración 0006: foto y encuadre de la cita. Código: `web/src/features/kiosco/reader.tsx`, `web/src/features/brochure/contact.ts`.

## 18. Tamaño de lectura (15 dic 2026)

- **Problema:** al hojear en un PC la página mide entre 430 y 540 px de ancho, y el texto quedaba en 10 a 13 px.
- **Regla:** el texto busca 15 px en pantalla, con un tope para que quepa en la página; en páginas grandes y en el PDF manda la proporción (2,5 % del ancho, unos 15 pt en A4; los brochures de noviembre usaban 2,0 %). Los textos pequeños (marca, diseñador, notas, número) buscan 11,5 px. Al usar zoom o lupa todo crece parejo.
- **Espacio:** columnas de texto más anchas, foto horizontal un poco más baja en Revista, y tope menor para textos de más de 215 letras. Al hojear, las barras ocupan menos y la página es más grande.
- **Comprobado** con las 80 fichas en las 4 plantillas (350, 465 y 794 px de ancho): ninguna se monta ni se corta. Textos de portada, introducción, índice y contraportada, en su largo máximo recomendado (introducción: título 50 letras, texto 240; nota 85).
- En el celular, para leer está la vista Lectura (17 px); al hojear, doble toque amplía.

## 19. Doblez y sonido al hojear (15 dic 2026)

- **Doblez:** a dos páginas se ve la línea del pliegue y una sombra que se hunde hacia el lomo. No va en el PDF.
- **Página:** roce de papel que dura lo mismo que el giro, más corto al saltar varias páginas.
- **Acceso:** los archivos `.aac` quedan fuera del filtro de sesión para que los clientes los oigan.

## 20. Música por brochure (15 dic 2026)

- **En el armado:** el paso Diseño tiene la sección Música, con un interruptor y cinco pistas para elegir: Romantic 02 (por defecto), Majestic, See Line Funk, Hip Hop 01 y Hip Hop Two. Cada una se puede escuchar ahí mismo.
- **Al hojear:** suena la pista del brochure a un volumen tenue (40 %). El panel de sonido deja apagarla, cambiar el volumen y apagar el sonido de la página (tecla M: música). Quien lee no cambia la pista. Lo que ajusta se recuerda en su navegador.
- La elección se guarda en el borrador, se copia al duplicar y queda fija en cada versión publicada. Las versiones publicadas antes suenan con Romantic 02.
- Se detiene al cerrar, al cambiar de pestaña o al bloquear el celular. El PDF no lleva música.
- Migración 0007: `brochures.music` (vacío = sin música). Autores, licencia y cómo agregar pistas: `docs/musica.md`.

## 21. Fotos de las fichas (15 dic 2026)

- **Por qué:** cada plantilla recorta distinto. De las 80 fotos de la carga inicial, en Revista se ve en promedio el 41 % de una vertical, y a página completa el 40 % de una horizontal. La ficha solo mostraba el mínimo de Galería.
- **Medidas recomendadas:** vertical de 1250 × 1875 px, que sirve para todo (la lámpara en la mitad central); horizontal de 1600 × 1000 px, para todas las plantillas menos destacar. Evitar las cuadradas. La guía se ve antes de crear la ficha y al subir la foto.
- **Así queda en cada plantilla:** miniaturas con el recorte real en Galería, Revista, Nocturna, Color y Destacado. Cada una dice si la foto alcanza o se ve borrosa, y qué parte se ve. Cambian en vivo con el encuadre.
- **Encuadre propio para Revista,** opcional. Solo afecta las páginas de modelo en esa plantilla; las demás usan el general. Al cambiar la foto, los dos vuelven al centro.
- Las medidas y proporciones salen de un solo lugar: `web/src/lib/images/sizes.ts`. Migración 0008: `fichas.ambient_framing_revista`.

## 22. Guardado (16 dic 2026)

- **Dos niveles en el brochure.** Respaldo automático: cada cambio llega al servidor en menos de un segundo, y mientras tanto queda en el navegador. Guardar: lo que la persona confirma con el botón **Guardar borrador**, fijo arriba, o al salir.
- **Al salir con cambios** se pregunta: Guardar y salir, Salir sin guardar (vuelve a la última vez que se guardó) o Seguir editando. Cubre los enlaces, cambiar de opción, el botón Atrás del navegador y Salir de la cuenta. Al cerrar o recargar la pestaña pregunta el navegador, con su propio mensaje.
- **Sin publicar, queda como borrador.** Los clientes no ven nada hasta que se publica; si ya había una versión, el link la sigue mostrando.
- **Fichas y Ajustes:** la misma barra fija con Guardar y la misma pregunta. No se guardan solos.
- **Si no alcanzó a guardarse** (sin conexión, sesión vencida, pestaña cerrada), al volver se ofrece recuperarlo. La copia queda en ese navegador hasta 30 días.
- **Imágenes subiendo:** si se intenta salir, avisa que la imagen se perdería.
- Duplicar guarda primero, para que la copia salga con los últimos cambios.
- Código: `web/src/lib/leave-guard.ts`, `web/src/components/leave-dialog.tsx`, `web/src/lib/use-backup.ts` y `armado/use-draft.ts`.

## 23. Auditoría y cuadrícula de los catálogos (16 dic 2026)

- **Hallazgo:** cada tipo de página tenía sus márgenes (de 5,5 % a 11 % del ancho) y alturas. En 19 de 40 pares de páginas, las fotos empezaban a distinta altura.
- **Cuadrícula** (variables en `.pg`, `brochure.css`): margen `--m` (9 %; 7 % en Revista), línea de inicio `--start` (17 % del ancho; 27 % en Revista) y un solo recuadro vertical (36 × 59,3 % del ancho) para introducción, índice y modelos. Franja, logo y número van a la misma altura en todas.
- El título queda a ras con el borde superior de la foto. Producto y dibujo comparten la base y arrancan en el borde del texto; el dibujo creció.
- En celular (vista Lectura), los dibujos van a todo el ancho para que se lean las medidas.
- **Comprobado** con las 80 fichas, 4 plantillas, 3 tamaños, con y sin marca: 0 pares con fotos a distinta altura y ningún texto montado. Entre una foto vertical y una horizontal, los títulos quedan a distinta altura por diseño.
- Afecta también lo publicado que se ve en el link; los PDF guardados no cambian.

## 24. Fotos por formato, varios tipos y mes opcional (16 dic 2026)

- **Fotos por formato en la ficha.** Además de la principal, cada ficha puede tener una foto vertical (1000 × 1650 px; Galería, Nocturna y Color), vertical alta (700 × 2060; Revista), horizontal (1600 × 960) y de página completa (1500 × 2120; modelo destacado). Cada formato tiene su encuadre. Reemplaza el encuadre de Revista del punto 21.
- **Sin la foto del formato** se usa la que mejor se adapta de la ficha: la que más se ve y menos se agranda, con preferencia por la principal (`web/src/features/brochure/photos.ts`).
- **Calidad en tres niveles:** Nítida (150 ppp o más), Aceptable (hasta 110) y Borrosa. Solo se avisa la borrosa: en las fichas, los avisos bajaron de 48 a 20.
- **Pantalla de la ficha:** pestañas (datos, fotos, dibujo y producto) y la página en grande por estilo y forma. "Ver de cerca" usa la foto del PDF.
- **Alerta en el armado:** al elegir plantilla, dice a qué modelos les falta foto (sale borrosa o se ve menos de la mitad) y deja subirla ahí. Cada plantilla muestra cuántas fotos quedan por mejorar.
- **Forma de la página por modelo:** si la ficha tiene vertical y horizontal, se elige en el paso Modelos.
- **Varios tipos de luminaria** en un brochure. El título es "Stock de iluminación decorativa" (se cambia en Ajustes o en el brochure) y el índice va agrupado. Se guardan unidos: "apliques+mesa".
- **Mes y año opcionales,** en un calendario. Encendido en los que van por tipo y apagado en los de cliente. Sin mes, no sale en la portada ni en el link.
- **Plataforma:** fichas en cuadrícula con "Ver más", menú completo en celular y página entera al abrir el link en PC.
- Migraciones 0009 (`ficha_photos`) y 0010 (`brochures.period` opcional, `brochure_items.layout`).

- **Biblioteca, ver una foto en la página:** una sola página grande y completa; al lado se elige la página y la plantilla, con la calidad de la foto en cada una. Se pasa de foto con Anterior y Siguiente o con las flechas. Código: `web/src/features/biblioteca/photo-view.tsx`.

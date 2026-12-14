# Catálogos La Nuit — Plan v1

> **Reemplazado por `plan-v2.md`.** Este documento asumía conexión directa al inventario y queda solo como historial.

Fecha: 25 nov 2026 · Fuente: formulario de Sofía, captura del inventario, 4 catálogos de Canva (noviembre 2026).

## 1. Lo que encontramos

### Inventario (Google Sheet "INVENTARIO LA NUIT-ONE")
- Pestañas: `INV LA NUIT`, `INV ONE`, `OUTLET LANUIT`.
- Columnas: código (algunos con link a la web de la marca), REFERENCIA (nombre), IMAGEN 1, IMAGEN 2, MARCA, CANTIDAD, UBICACION, BODEGA, FUNCIONALIDAD (Accesorio / Estructural / Decorativa), USO (Pared / Techo / Piso / Accesorio), ESPECIFICACION (vacía).
- Unidad = **referencia (SKU)**. Nombres mezclan idiomas y formatos ("BB N B BB", mayúsculas irregulares). Hay filas con cantidad 0.
- Las imágenes parecen estar *dentro de la celda*. La API de Sheets no siempre las expone como URL: hay que confirmarlo con acceso real.

### Catálogos de Canva
| Catálogo | Páginas | Productos |
|---|---|---|
| Stock apliques decorativos | 25 | 21 |
| Stock piso | 13 | 9 |
| Stock mesa | ~25 | ~21 |
| Stock descolgadas (suspensión) | 34 | ~28 |

- Se organizan **por tipo de luminaria**, no por marca. Cada uno mezcla marcas (Vibia, Lodes, Artemide, LedsC4, Marset, Zafferano, Studio M).
- Unidad = **modelo o colección** ("Tolomeo", "Invisible", "Flamingo"), no SKU.
- Plantilla fija, A4 vertical:
  1. Portada: foto de ambiente, logo LA NUIT dorado, "Stock [tipo] · [Mes, Año]".
  2. Intro "La iluminación como elemento arquitectónico" + logos de marcas.
  3. Índice: modelo → página.
  4. Página de producto, dos diseños que se alternan:
     - A: título + texto + dibujo de dimensiones a la izquierda, foto de ambiente a la derecha.
     - B: foto de ambiente arriba, título + texto + dibujo de dimensiones abajo.
     - Ambos llevan el logo de la marca y una franja de pie con LA NUIT y número de página.
  5. Contraportada: web, WhatsApp, Instagram.
- No muestran código, cantidad, precio, acabado ni datos técnicos (W, K, IP).

### La brecha
El inventario dice **qué hay** (SKU + cantidad). El catálogo muestra **cómo se vende** (modelo + texto + fotos + dimensiones). Nada conecta los dos: Sofía hace ese cruce a mano cada mes. Ahí se pierden las horas y ocurren los errores.

## 2. La solución

**Fuente de stock:** el Sheet actual, sin cambiar cómo trabaja la bodega. La app solo lo lee.

**Ficha de modelo (nuevo):** se crea una vez por modelo.
- Nombre, marca, categoría (Apliques / Piso / Mesa / Descolgadas / …).
- Texto editorial, foto de ambiente, foto de producto sin fondo, dibujo de dimensiones.
- Lista de referencias del inventario que pertenecen al modelo (acabados y variantes).

**Regla de publicación:** un modelo aparece en el catálogo si la suma de stock de sus referencias es mayor que 0, o si está marcado como "llega pronto".

**Salidas:**
1. Catálogo web en vivo por categoría, con un link fijo para el equipo comercial y un botón "Cotizar por WhatsApp" en cada modelo.
2. PDF A4 con el mismo diseño de Canva, generado en un clic con el mes actual en la portada.

**Panel de Sofía:**
- "En stock sin ficha": referencias con cantidad > 0 que no están en ningún modelo. Esto arregla que lo nuevo no se ofrezca.
- "Ficha sin stock": se oculta sola. Esto arregla que se ofrezca lo agotado.
- Crear ficha asistida: se pega el link de la marca, la IA propone nombre, texto y medidas, Photoroom quita el fondo, Sofía revisa y aprueba.

**KPI:** de ~medio día por mes a menos de 1 hora; cero modelos agotados en el catálogo.

## 3. Stack propuesto
- Next.js en Vercel (web + panel + generación de PDF).
- Supabase: fichas, imágenes y usuarios.
- Google Sheets API con cuenta de servicio de solo lectura.
- Photoroom API (~US$0,02 por imagen).
- Claude API para extraer y redactar fichas.

## 4. Fases
1. **Plantilla y datos de muestra:** replicar el diseño Canva en web + PDF con 5 modelos reales.
2. **Conexión al inventario:** lectura del Sheet, regla de stock, panel de alertas.
3. **Fichas:** CRUD de fichas, carga de imágenes, migración de los ~80 modelos de los Canva actuales.
4. **Ficha asistida:** IA + Photoroom.
5. **Web pública y WhatsApp.**

## 5. Preguntas para Sofía
1. ¿Qué pestañas alimentan el catálogo: `INV LA NUIT`, `INV ONE`, `OUTLET`?
2. ¿Cómo se decide qué entra? Los catálogos parecen ser solo `DECORATIVA`. ¿Lo estructural queda fuera?
3. ¿Cómo se mapea USO → catálogo? No vimos "Mesa" ni "Descolgada" en la columna USO.
4. ¿Cuántas referencias hay en total, y cuántas en stock en un mes típico?
5. ¿Quieren también catálogos por marca, además de por tipo?
6. Compartir el Sheet con una cuenta de servicio (solo lectura) y los archivos fuente de las fotos y dibujos de dimensiones.

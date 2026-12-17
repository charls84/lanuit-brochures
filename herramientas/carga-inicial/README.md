# Carga inicial desde los brochures de Canva

Saca de los PDF de Canva una ficha por página de modelo (nombre, variante, marca, diseñador, texto y fotos) y arma el paquete que se importa a la plataforma. Los PDF y el paquete son material de La Nuit: viven en `docs/` y no se suben al repositorio.

Requisitos: Node 24, `pdfjs-dist@4` instalado en una carpeta aparte y `sharp` (el de `web/node_modules`).

1. `extract-images.mjs <pdfjs> <sharp> <pdf> <salida>`: extrae las imágenes de cada página con su tamaño y posición.
2. `analyze.mjs <pdfjs> <sharp> <pdf> <salida> <tipo>`: título y variante por tamaño de letra, texto, y clasifica cada imagen (ambiente, dibujo, producto, logo).
3. `logos.mjs <sharp> <carpeta>`: agrupa las imágenes que se repiten en varias páginas; los grupos se nombran a mano en `build.mjs` (BRANDS).
4. `build.mjs <carpeta>`: arma la ficha propuesta de cada página y los avisos (texto cortado, texto repetido, marca sin identificar, foto pequeña).
5. `package.mjs <sharp> <carpeta> docs/carga-inicial`: copia las imágenes, escribe `manifiesto.json` y la hoja `revision.html`.
6. `logos-paquete.mjs <carpeta> docs/carga-inicial`: agrega el logo de cada marca al paquete (mismo mapa BRANDS que build.mjs).

Las páginas de modelo de cada brochure están en `RANGES` (build.mjs). Las fotos que salen del PDF están comprimidas por Canva: sirven de provisionales hasta tener las originales.

# Música de los brochures

Pistas que se pueden elegir al armar un brochure. Suenan al hojear, en la plataforma y en el link del cliente.

| Pista | Autor | Fuente | Archivo |
|---|---|---|---|
| Romantic 02 (por defecto) | Lily J | `https://assets.mixkit.co/music/753/753.mp3` | `romantic-02.aac` |
| Majestic | Diego Nava | `https://assets.mixkit.co/music/475/475.mp3` | `majestic.aac` |
| See Line Funk | Alejandro Magaña | `https://assets.mixkit.co/music/105/105.mp3` | `see-line-funk.aac` |
| Hip Hop 01 | Lily J | `https://assets.mixkit.co/music/737/737.mp3` | `hip-hop-01.aac` |
| Hip Hop Two | Francisco Alvear | `https://assets.mixkit.co/music/666/666.mp3` | `hip-hop-two.aac` |

## Licencia

Mixkit Stock Music Free License, consultada el 15 de diciembre de 2026 en <https://mixkit.co/license/#musicFree>.

- **Permite:** uso gratuito en proyectos comerciales, modificar las pistas y reproducirlas en cualquier sitio web. No exige dar crédito.
- **No permite:** CD o DVD, videojuegos, radio o televisión, remezclarlas, presentarlas como propias ni registrarlas en servicios de derechos.

## Cambiar o agregar una pista

1. Guardar el original en `docs/musica-opciones` (no va en el repositorio).
2. Agregarlo en `web/scripts/musica/preparar.mjs` y en `web/src/features/brochure/music.ts`.
3. Desde `web`, correr `node scripts/musica/preparar.mjs ../docs/musica-opciones`. Deja todas al mismo volumen, con entrada y salida suaves.

No se debe quitar una pista que ya use un brochure publicado: ese brochure pasaría a sonar con la pista por defecto.

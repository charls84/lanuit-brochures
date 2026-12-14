# Brochures La Nuit

Plataforma para armar los brochures de producto de La Nuit Iluminación: fichas de modelo, armado del brochure, aprobación de César Ortiz y publicación en PDF y link.

Proyecto de DOUX.WORK.

## Estado

- `prototype/` — prototipo clicable con datos de muestra. Es lo que se publica hoy en Vercel.
- `docs/plan-v2.md` — decisiones de producto, alcance del MVP y pendientes.
- La aplicación real todavía no está construida.

## Ambientes

| Ambiente | Rama | Vercel |
|---|---|---|
| Producción | `main` | Production |
| Staging | `staging` | Preview |

Las bases de datos (Neon) se conectan desde Vercel y no se guardan en este repositorio.

## Ver el prototipo en el computador

```
node prototype/server.js
```

Luego abrir http://localhost:4173.

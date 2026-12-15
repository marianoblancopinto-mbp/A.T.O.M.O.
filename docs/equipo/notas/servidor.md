# Notas — servidor

## Estado actual
- Sin tareas en curso.

## A tener en cuenta
- En la nube no se llega a `atomo2100.vercel.app` desde la terminal (el proxy lo bloquea). Sí se
  puede leer `/api/health` con WebFetch y jugar con el navegador remoto.
- `/api/health` dice si la base responde y qué variable usa (nunca su valor).
- `npm run lint` tiene 63 errores viejos; por eso no está en GitHub Actions todavía (T12).

## Bitácora
- 2026-12-15 — claude/project-thread-fifihu — T04: GitHub Actions corre tests y builds en cada PR.

# Notas — servidor

## Estado actual
- Rol recién creado (2026-12-15). Sin trabajo en curso.

## A tener en cuenta
- En vivo: servidor Colyseus en Render (`atomo-server.onrender.com`, plan gratis: se duerme a los
  ~15 min y tarda ~50 s en despertar). El cliente lo encuentra por `VITE_SERVER_URL`, que Vercel
  incrusta al compilar.
- Correspondencia: función `/api` en Vercel + Postgres (Neon). `/api/health` dice si hay base.
- Al 2026-12-15 no hay chequeos automáticos en los PR (T1).

## Bitácora
- 2026-12-15 — claude/project-thread-y11gnv — se crea el rol.

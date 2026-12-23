# Notas — servidor

## Estado actual
- T1 en PR #9. T2 en curso: falta lo que no se llega a ver desde la nube (Render, JS del sitio).

## A tener en cuenta
- En vivo: servidor Colyseus en Render (`atomo-server.onrender.com`, plan gratis: se duerme a los
  ~15 min y tarda ~50 s en despertar). El cliente lo encuentra por `VITE_SERVER_URL`, que Vercel
  incrusta al compilar.
- Correspondencia: función `/api` en Vercel + Postgres (Neon). `/api/health` dice si hay base.
- Al 2026-12-15 no hay chequeos automáticos en los PR (T1).
- Desde la terminal de la nube no se llega a `atomo2100.vercel.app` ni a Render (el proxy lo
  bloquea). `/api/health` se lee con WebFetch y el sitio se juega con el navegador remoto.

## Bitácora
- 2026-12-15 — claude/project-thread-y11gnv — se crea el rol.
- 2026-12-15 — claude/project-thread-fifihu — T1: `verificar.yml` (PR #9). T2: `/api/health` ok; crear En vivo falla al instante.
- 2026-12-15 — claude/project-thread-fifihu — T12: test de una ronda completa por el servicio (ataque, defensa a mano, defensa y turno vencidos), en memoria y Postgres.
- 2026-12-16 — claude/project-thread-fifihu — T13: cuentas (`atomo_accounts`, `/api/accounts`, `/api/sessions`, `/api/me`); crear y unirse piden sesión; volver con la cuenta agrega una llave al asiento (`tokenHashes`, hasta 8). `gamesOf` busca por `seats @> [{accountId}]`.
- 2026-12-16 — claude/project-thread-fifihu — T16: `end` en el servicio (sala: cancela; juego: END_GAME).
- 2026-12-16 — claude/project-thread-fifihu — T20: asientos `bot: true`; `create(token, settings, bots)` sólo para Dev (`isDevKey`); `withBots` después de cada comando, al empezar y en `get` (`advance` = plazos + IAs). La cuenta Dev se inserta sola en `login` con PIN 0000; `createAccount` rechaza ese alias. `/me` devuelve `isDev`.

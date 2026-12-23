# A.T.O.M.O. — guía para Claude

Juego de estrategia por turnos en línea, 2 a 8 jugadores, sobre un mapa mundial. Dos modos:
**En vivo** (servidor Colyseus en Render) y **Correspondencia** (API en Vercel + Postgres). El
cliente está en Vercel (`atomo2100.vercel.app`). Arquitectura, protocolo y despliegue: `README.md`.

## Correr

```
npm install
npm test            # motor, sesión y API
npm run server      # servidor En vivo (localhost:2567)
npm run api         # API de Correspondencia (localhost:3001, en memoria sin DATABASE_URL)
npm run dev         # cliente (Vite)
```

## Equipo: cómo una sesión toma un rol

El proyecto se trabaja con un equipo de roles (`docs/equipo/EQUIPO.md`): experto de producto
(`producto`, lead), experto técnico (`tecnico`) y los especialistas motor, servidor y cliente.
Toda sesión nueva, antes de tocar nada:

1. **Identifica su rol**: el que nombra el pedido; si no nombra ninguno y la tarea cae claramente
   en uno, toma ese y lo dice. Una sesión para "lo que toque" es **producto**.
2. Lee `docs/equipo/EQUIPO.md` (el rol tiene que figurar `activo`), su manual
   (`docs/equipo/manuales/`), su definición (`.claude/agents/<rol>.md`) y sus notas
   (`docs/equipo/notas/<rol>.md`).
3. Trabaja dentro de su alcance, con `docs/TAREAS.md`. Las decisiones están en `docs/DECISIONES.md`.
4. Al terminar actualiza sus notas, en el mismo commit que su trabajo.

## Reglas

- **Poco texto (D12, Mariano):** nada de texto que no agregue nada. Sin textos de ayuda redundantes,
  subtítulos ni frases de ambiente debajo de botones o títulos: alcanza con la etiqueta pelada. Sólo
  queda el texto que cambia lo que el jugador hace (un dato, un aviso, un error).
- **Estándar de diseño común:** `docs/equipo/ESTANDAR-DISENO.md` vale para todos los proyectos y toda
  sesión lo sigue. Lo mantiene Iris: no se edita desde acá; los cambios se le piden con un issue
  `solicitud`, y la copia se mantiene idéntica a la de `taller`.
- Nadie commitea en `main`: rama + PR por tarea. Desde D10 el lead (producto) mergea sus PRs cuando
  todos los chequeos pasan, sin pedirle permiso a Mariano, y le cuenta qué mergeó. Lo que llega a
  `main` se publica solo (Vercel y Render). Vercel, Render y la base siguen siendo de Mariano.
- El servidor es la única autoridad: las reglas viven en `shared/` (el motor), nunca en la
  pantalla.
- Regla de Mariano (2026-12-14): *"let's not waste time on windows/linux cross compatibility at
  the very start of the project, we will work on it only if the platform is launched to actual
  users."*
- Textos en español rioplatense, escritos directo en UTF-8 (`.agent/workflows/encoding-rules.md`).

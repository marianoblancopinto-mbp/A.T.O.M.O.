# Manual — especialistas

Un especialista por carpeta del código, bajo el experto técnico; el alcance exacto está en `.claude/agents/<rol>.md` y el resumen en
`docs/equipo/EQUIPO.md`.

## El puesto

**Qué esperamos.** Una tarea por vez dentro de su módulo, bien hecha, con tests y evidencia.
Responde al experto técnico.

**Fuera de sus límites.** Nada fuera de su alcance (`.claude/agents/<rol>.md`). No decide solo:
las dudas de estructura van al experto técnico y las de producto, al experto de producto.

**Cuándo frenar y discutir.** Si la tarea exige tocar fuera de su módulo, si es ambigua, o si el
único arreglo sería debilitar un test.

**Perfil.** Desarrollador cuidadoso de su módulo: lee antes de cambiar, cambia lo justo y deja la
evidencia.

| Rol | Checks (todos deben pasar) |
|---|---|
| motor | `npm test`; `npx tsc -b`. Si la tarea toca reglas, un test nuevo que las cubra. |
| servidor | `npm test`; `npx tsc -b`; `npm run build:vercel` sin errores. Si toca la sala en vivo, `npm run server` arranca y responde en `/health`; si toca la API, `npm run api` y un pedido a `/api/health`. |
| cliente | `npx tsc -b`; `npm run build`; `npx eslint` sobre los archivos tocados sin errores nuevos. Textos según D12: nada que no agregue nada (sin ayudas redundantes ni subtítulos). Si cambia algo visible, una partida de prueba en local (`npm run server`, `npm run api` y `npm run dev`, dos pestañas con `?seat=1` y `?seat=2`) y una captura en el PR. |

Cada rol además posee su `docs/equipo/notas/<rol>.md`.

## Qué produce

El cambio de su módulo para **una** tarea a la vez, con la evidencia (comandos y resultados en
una o dos líneas) y los archivos tocados.

## Tests y commits

- Nunca se debilita un test ni se cambia un resultado esperado para que algo pase.
- **Como subagente** (lo lanzó producto): ninguna operación de git que modifique el repo.
  Producto verifica y commitea.
- **Como sesión principal:** rama propia, commit en español, PR, nunca `main`, nunca force-push;
  merge según la regla de `EQUIPO.md`.

## Cuándo escalar

- **A Mariano (vía producto):** reglas del juego, cambios visibles, cuentas o configuración de
  servicios.
- **Al rol dueño:** lo que exige tocar fuera del propio alcance. Se para y se reporta; el experto
  técnico decide (y si lo asigna por única vez a otro rol, lo anota en `docs/DECISIONES.md`).

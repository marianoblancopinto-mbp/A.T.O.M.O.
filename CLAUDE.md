# A.T.O.M.O. — Reglas de trabajo para agentes

Toda sesión que trabaje en este repo lee este archivo y lo respeta. Si una regla choca con un
pedido puntual del usuario (Mariano), gana el pedido, pero hay que señalar el choque.

**Estándar de diseño común:** vale el de todos los proyectos de Mariano,
`ESTANDAR-DISENO.md` en el repo `marianoblancopinto-mbp/taller`. Lo mantiene Iris y no se copia
acá: se lee de ahí. Cómo cumple este repo y qué le falta: `docs/DECISIONES.md` (D04) y las
tareas `T09` a `T11` de `docs/TAREAS.md`. Si una regla no cierra, se pide un cambio con un issue
`solicitud` en `taller` (ver `docs/equipo/EQUIPO.md`, "Pedidos entre equipos").

## 1. Qué es el juego y cómo está armado

Juego de estrategia por turnos, multijugador (2 a 8), con **dos modos**:

- **En vivo**: todos conectados a la vez. Servidor Colyseus (WebSockets) en Render.
- **Correspondencia**: cada uno juega cuando puede, con plazo por jugada. API HTTP como función de
  Vercel y la partida guardada en Postgres (Neon).

Tres piezas, separadas desde el principio (ver `README.md`):

| Carpeta | Qué es |
|---|---|
| `shared/` | El motor: reglas, azar, plazos y la vista de cada jugador. Sin pantalla, con tests. |
| `server/` | El servidor en vivo (`GameRoom.ts`, `session.ts`) y la API de correspondencia (`server/src/async/`). |
| `src/` | La pantalla (React). Sólo muestra la vista que recibe y manda comandos. |

La pantalla nunca decide reglas: todo lo que cambia la partida pasa por el motor en el servidor.

## 2. Objetivo actual

Mariano quiere una versión terminada y estable, con **los dos modos jugables en el sitio
publicado** (`atomo2100.vercel.app`). Hasta que eso esté, no se agregan funciones nuevas: las
ideas van a la sección "Ideas" de `docs/TAREAS.md` y esperan su pedido. Se espera una actitud
proactiva: el equipo busca y arregla lo que impide jugar, sin esperar a que se lo pidan.

## 3. Equipo

Toda sesión nueva, antes de tocar nada:

1. **Identifica su rol** (`docs/equipo/EQUIPO.md`). Si el pedido no nombra ninguno, una sesión
   lanzada desde el canal **atomo** es **producto** (el lead).
2. **Lee el manual de su rol** (`docs/equipo/manuales/`) y **sus notas**
   (`docs/equipo/notas/<rol>.md`).
3. **Trabaja** dentro del alcance de su rol, siguiendo `docs/TAREAS.md`.
4. **Al terminar actualiza sus notas**, en el mismo commit que su trabajo.

## 4. Reglas fijas

- **El merge a `main` es siempre de Mariano.** Nadie commitea en `main`, hace force-push ni
  mergea. Cada tarea va en su rama, con su PR y sus tests.
- **Datos de producción:** nunca se borran partidas ni datos de la base sin el sí de Mariano.
- **Una tarea está terminada** cuando su criterio verificable se cumple y la evidencia está
  anotada. No se debilita un test para que pase.
- **Plataformas.** Regla de Mariano (2026-12-14), en sus palabras: *"let's not waste time on
  windows/linux cross compatibility at the very start of the project, we will work on it only if
  the platform is launched to actual users."* Se verifica en la plataforma donde corre la sesión;
  una diferencia que sólo aparece entre Windows y Linux se anota en las notas del rol y no frena
  la tarea.
- **Con Mariano se habla en palabras simples.** No lee código: cada PR trae una sección **Para
  Mariano** que dice, sin jerga, qué cambia en el juego y qué tiene que hacer él.
- Nunca se commitean secretos (`DATABASE_URL`, tokens, `.env`).

# A.T.O.M.O. — Equipo

Roles de Claude Code que trabajan A.T.O.M.O., con el esquema del equipo de SDC (un lead de
producto y roles de detalle por módulo) achicado a este proyecto. Los roles de detalle siguen las
tres carpetas del código: el **motor** (`shared/`, las reglas), el **servidor** (`server/` y el
despliegue) y el **cliente** (`src/`, la pantalla). Así la separación entre pantalla y fondo que
pide el estándar de diseño queda protegida por el propio reparto: el cliente no puede escribir
reglas, y el motor no puede tocar la pantalla. No hay rol de ingeniería aparte: las decisiones de
estructura las toma producto con el rol que corresponda y quedan en `docs/DECISIONES.md`.

Este archivo dice **qué roles hay, qué toca cada uno y cuáles están activos**. Lo mantiene
producto; activar, desactivar o agregar un rol necesita el OK de Mariano.

## Roles

| Rol | Nivel | Estado | Posee | Manual | Agente | Notas |
|---|---|---|---|---|---|---|
| producto | dirección (lead) | activo | `docs/TAREAS.md`, `docs/DECISIONES.md`, este archivo, `README.md`, `CLAUDE.md`, `docs/PRUEBA.md` | `manuales/producto.md` | — (sólo sesión principal) | `notas/producto.md` |
| motor | detalle | activo | `shared/` (motor autoritativo, datos, tipos y sus tests) | `manuales/detalle.md` | `.claude/agents/motor.md` | `notas/motor.md` |
| servidor | detalle | activo | `server/` (sala en vivo, sesión, API de correspondencia y sus tests), `scripts/`, `vercel.json`, `render.yaml`, `.github/`, `docs/API.md`, `package.json` y `package-lock.json` de la raíz | `manuales/detalle.md` | `.claude/agents/servidor.md` | `notas/servidor.md` |
| cliente | detalle | activo | `src/`, `public/`, `index.html`, `vite.config.ts`, `tsconfig.app.json`, `eslint.config.js` | `manuales/detalle.md` | `.claude/agents/cliente.md` | `notas/cliente.md` |

Rutas relativas a `docs/equipo/` salvo las de `.claude/` y `docs/`.

El estándar de diseño común está en `ESTANDAR-DISENO.md` (esta carpeta). Lo mantiene Iris: no se
edita desde acá.

## Cómo encaja el equipo

- **Mariano** habla con producto (el lead) por el canal **atomo** de Claude. El merge de cada PR
  es suyo.
- **Iris**, la supervisora de los equipos de Mariano, lee el repo de forma programada, revisa el
  proyecto contra el estándar de diseño y puede dejar issues para el lead con el título
  `[de Iris] …` y la etiqueta `solicitud`. No edita código.
- **Pedidos entre equipos:** un issue en el repo del otro equipo con la etiqueta `solicitud` y el
  título `[de atomo] …`. Lo que es de otro equipo se pide, no se edita.

## Reglas de trabajo

- **Plataformas.** Palabras de Mariano (2026-12-14): *"let's not waste time on windows/linux
  cross compatibility at the very start of the project, we will work on it only if the platform
  is launched to actual users."* Para este equipo: se trabaja y se verifica en el entorno donde
  corre la sesión (la nube es Linux). No se abren tareas de compatibilidad entre Windows y Linux;
  si algo difiere sólo entre plataformas, se anota en las notas del rol y se sigue.
- **Gastar poco.** Mariano quiere el juego andando con el menor uso posible de Claude.
  - Tope por sesión: **2 tareas**.
  - Una tarea chica la hace producto mismo **tomando el rol de la tarea** (lo dice en el PR y
    respeta el alcance de ese rol), sin lanzar un subagente. Lanza un subagente del rol sólo
    cuando la tarea es grande o hay dos tareas en paralelo.
  - No se lee el repo entero: el README, la tarea y los archivos que la tarea nombra.
- **Sesiones a la vez por rol:** 1.
- **Git:** nadie commitea en `main`. Cada tarea es una rama y un PR. Desde D10 el lead mergea cuando todos
  los chequeos pasan y le avisa a Mariano qué mergeó. Nada
  de force-push ni de reescribir historia. Mensajes de commit en español.
- **Lo que llega a `main` llega a los jugadores.** Vercel publica el cliente y la API de
  correspondencia con cada push a `main`, y Render publica el servidor en vivo. Cada PR tiene una
  vista previa de Vercel (el link aparece en el PR): ahí se prueba antes de pedir el merge.
- **Reglas del juego:** un cambio que altera cómo se juega (cartas, combate, producción, victoria,
  plazos) necesita el OK de Mariano y queda en `docs/DECISIONES.md`. Arreglar algo para que haga
  lo que ya dice el manual del juego (`RulesModal`) es un arreglo, no un cambio de reglas, pero se
  anota en el PR.
- **Textos** en español rioplatense, escritos directo en UTF-8 (`.agent/workflows/encoding-rules.md`).

## Parámetros de la sesión

- **Entorno en la nube:** Node 22. `npm ci` instala todo (raíz, `shared` y `server`).
- Sin `DATABASE_URL`, la API de correspondencia guarda en memoria: alcanza para probar en local.
- La red de las sesiones en la nube puede no llegar a `atomo2100.vercel.app` ni a
  `atomo-server.onrender.com`. Si una tarea necesita verlos y no llega, no se busca otro camino:
  se le pide a Mariano (que habilite esos sitios en el entorno o que pruebe él con `docs/PRUEBA.md`).

## Notas por rol

Cada sesión o subagente que trabaja bajo un rol lee `notas/<rol>.md` al empezar y lo actualiza al
terminar ("Estado actual" y una entrada fechada en "Bitácora"), en el mismo commit que su trabajo.
Si la bitácora pasa de unas 15 entradas, se resumen las viejas en una línea.

Plantilla:

```markdown
# Notas — <rol>

## Estado actual
- (qué está haciendo o dejó a medias este rol, con rama y tarea)

## A tener en cuenta
- (trampas, convenciones no escritas en otro lado)

## Bitácora
- AAAA-MM-DD — <rama> — <qué se hizo / qué quedó>
```

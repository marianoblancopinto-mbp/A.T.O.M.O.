# A.T.O.M.O. — Equipo

Quién trabaja A.T.O.M.O. y cómo. Sigue la plantilla de equipos de Ada (2026-12-17): un **experto
de producto**, que es el lead, un **experto técnico** y tres **especialistas** que siguen las
carpetas del código: el **motor** (`shared/`, las reglas), el **servidor** (`server/` y el
despliegue) y el **cliente** (`src/`, la pantalla). Así la separación entre pantalla y fondo que
pide el estándar de diseño queda protegida por el propio reparto: el cliente no puede escribir
reglas, y el motor no puede tocar la pantalla.

- **Tamaño:** grande: los dos expertos y tres especialistas.
- **Lead:** el experto de producto (`producto`).
- Los roles son **manuales** que una sesión lee para trabajar en ese puesto, no agentes prendidos
  todo el tiempo: así se gasta poco. Una misma sesión puede tomar más de un puesto si la tarea es
  chica (ver "Gastar poco"). Cada manual sigue el formato de un puesto de trabajo: qué esperamos,
  qué queda fuera, cuándo frenar y discutir, y el perfil.

Este archivo dice qué roles hay, qué toca cada uno y cuáles están activos. Lo mantiene el lead;
agregar o cambiar un rol pasa por Ada (que diseña los equipos) y necesita el OK de Mariano.

## A quién responde cada uno

| Puesto | Posee | Responde a | Tiene la última palabra en |
|---|---|---|---|
| Experto técnico | cómo se construye y se corre: código, tests, despliegues, el estándar de diseño | Iris | las decisiones técnicas del proyecto, dentro del estándar de Iris |
| Experto de producto | qué se hace y por qué: specs, prioridades, probar el resultado como usuario | el canal del product manager | el alcance y las prioridades del proyecto |
| Lead | la lista de tareas, hablar con Mariano en el canal del proyecto, mergear según sus reglas | Mariano | el orden de trabajo |
| Especialistas | motor, servidor y cliente, cada uno su carpeta | el experto técnico | nada por su cuenta |

El lead es uno de los dos expertos o un especialista, nunca un agente aparte.

## Cómo fluye el trabajo

1. Mariano o el product manager le traen una idea al experto de producto.
2. El experto de producto escribe una spec corta, dentro de lo que el flujo de trabajo, la
   infraestructura y el código permiten.
3. El experto técnico revisa que se pueda hacer, sugiere cambios y la parte en tareas.
4. El lead ordena las tareas; una sesión hace cada una, con una rama y un PR.
5. El experto de producto compara el resultado con la spec.

Si los dos expertos no coinciden, lo hablan. En lo técnico decide Iris; en prioridades, el
product manager.

## Roles

| Rol | Puesto | Estado | Posee | Manual | Agente | Notas |
|---|---|---|---|---|---|---|
| producto | experto de producto · **lead** | activo | `docs/TAREAS.md`, las decisiones de juego y de producto en `docs/DECISIONES.md`, este archivo, `README.md`, `CLAUDE.md`, `docs/PRUEBA.md` | `manuales/producto.md` | — (sólo sesión principal) | `notas/producto.md` |
| tecnico | experto técnico | activo | las decisiones técnicas en `docs/DECISIONES.md`, la arquitectura en `README.md`, el reparto de tareas entre motor, servidor y cliente | `manuales/tecnico.md` | — (sólo sesión principal) | `notas/tecnico.md` |
| motor | especialista | activo | `shared/` (motor autoritativo, datos, tipos y sus tests) | `manuales/especialistas.md` | `.claude/agents/motor.md` | `notas/motor.md` |
| servidor | especialista | activo | `server/` (sala en vivo, sesión, API de correspondencia y sus tests), `scripts/`, `vercel.json`, `render.yaml`, `.github/`, `docs/API.md`, `package.json` y `package-lock.json` de la raíz | `manuales/especialistas.md` | `.claude/agents/servidor.md` | `notas/servidor.md` |
| cliente | especialista | activo | `src/`, `public/`, `index.html`, `vite.config.ts`, `tsconfig.app.json`, `eslint.config.js` | `manuales/especialistas.md` | `.claude/agents/cliente.md` | `notas/cliente.md` |

Rutas relativas a `docs/equipo/` salvo las de `.claude/` y `docs/`.

El estándar de diseño común está en `ESTANDAR-DISENO.md` (esta carpeta). Lo mantiene Iris: no se
edita desde acá.

## Cómo encaja el equipo

- **Mariano** habla con el lead (el experto de producto) por el canal **atomo** de Claude.
- **Ada** diseña los equipos; el **canal del product manager** fija prioridades entre los
  proyectos; **Iris** tiene la última palabra en lo técnico.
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
  - Una tarea chica la hace el lead mismo **tomando el rol de la tarea** (lo dice en el PR y
    respeta el alcance de ese rol), sin lanzar un subagente. Lanza un subagente del rol sólo
    cuando la tarea es grande o hay dos tareas en paralelo.
  - No se lee el repo entero: el README, la tarea y los archivos que la tarea nombra.
- **Sesiones a la vez por rol:** 1.
- **Git:** nadie commitea en `main` ni hace force-push a `main`. Una rama y un PR por tarea.
  `git add <archivos>`, nunca `-A`. Sin reescribir historia. Mensajes de commit en español.
- **Merge (regla de Mariano, 2026-12-17):** si el trabajo lo pidió Mariano, la sesión mergea su
  propio PR cuando los chequeos pasan y está al día con `main`, sin pedirle permiso, y le cuenta
  qué mergeó. Lo que se le ocurre a un agente o a una IA (por ejemplo, arreglos que salen de una
  revisión) se le consulta antes. Para A.T.O.M.O. esto ya era así desde
  D10.
- **Uso:** gastar lo menos posible. Effort alto sólo para planificar, sesiones cortas, sin
  repetir trabajo ni lanzar subagentes que no hacen falta.
- **Estándar de diseño:** `docs/equipo/ESTANDAR-DISENO.md` vale siempre. Lo mantiene Iris: los cambios se le piden
  con un issue `solicitud`.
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

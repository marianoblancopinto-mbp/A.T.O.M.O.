# A.T.O.M.O. — Equipo

Roles de Claude que trabajan el juego. Es un equipo chico, a la medida del proyecto: un lead y
tres roles de desarrollo, uno por pieza. Tomado del equipo de SDC, sin los niveles de ingeniería
conceptual y básica: acá las decisiones de estructura las toma producto y las anota en
`docs/DECISIONES.md` (D01).

## Roles

| Rol | Qué posee | Estado | Manual | Notas |
|---|---|---|---|---|
| producto | `docs/TAREAS.md`, `docs/DECISIONES.md`, `docs/equipo/`, `CLAUDE.md`, `README.md` | activo | `manuales/producto.md` | `notas/producto.md` |
| motor | `shared/` (reglas, azar, plazos, vista por jugador) | activo | `manuales/desarrollo.md` | `notas/motor.md` |
| servidor | `server/`, `scripts/`, `vercel.json`, `render.yaml`, `.github/` | activo | `manuales/desarrollo.md` | `notas/servidor.md` |
| cliente | `src/`, `public/`, `index.html`, configuración de Vite y ESLint | activo | `manuales/desarrollo.md` | `notas/cliente.md` |

Rutas relativas a `docs/equipo/` salvo las de la columna "Qué posee".

Un cambio que toca dos piezas (por ejemplo, un campo nuevo en el motor que la pantalla muestra)
lo hace una sola sesión, con el rol de la pieza principal, y lo dice en el PR. Lo que no se
permite es tocar una pieza "de paso" para algo que no es la tarea.

## Parámetros de la sesión

- **Tope de tareas por sesión de producto:** 3. Cada tarea es una rama y un PR, con tests.
- **Ramas:** `claude/<tema>` o la que asigne la sesión. Nunca `main`.
- **Chequeos que tienen que pasar antes de abrir un PR:** `npm test` y `npm run build`
  (y `npm run build:vercel` si se tocó `server/` o `scripts/`). Los corre GitHub en cada PR.
- **Plataformas:** ver `CLAUDE.md` §4. No se abren tareas por diferencias entre Windows y Linux.

## Cómo encaja el equipo

A.T.O.M.O. es uno de varios proyectos de Mariano, cada uno con su equipo.

- **Mariano** habla con producto por el canal **atomo** de Claude. Lo que espera su decisión va
  en la sección **Para Mariano** del PR y en `notas/producto.md`.
- **Iris**, la supervisora de los proyectos de código, es dueña del diseño de los equipos y del
  estándar de diseño común. Puede leer este repo y dejar issues `solicitud` con `[de iris]` en el
  título. No edita código.
- **El merge** a `main` es de Mariano.

## Pedidos entre equipos

Un equipo no edita el repo de otro: le pide.

1. **Issue** en el repo del equipo que recibe, con la etiqueta `solicitud` y el título
   `[de <equipo>] <qué se pide>`. El cuerpo dice qué hace falta, para qué tarea y qué se
   considera hecho.
2. **Una línea** en las notas del rol que pide: `solicitud <repo>#<n>: <qué> (esperando)`. Al
   cerrarse, pasa a la Bitácora.
3. **Quien recibe:** producto mira los issues `solicitud` abiertos al empezar cada sesión y los
   acepta (los pasa a `TAREAS.md` con el número del issue) o los rechaza con el motivo en el issue.

Este equipo se identifica como `atomo` en esos títulos.

## Agregar o desactivar un rol

Lo propone producto con una entrada en `DECISIONES.md` y la fila en esta tabla con estado
`propuesto`; pasa a `activo` con el OK de Mariano. Un rol desactivado queda como
`inactivo (fecha, motivo)` y conserva sus notas.

## Notas por rol

Cada sesión que trabaja bajo un rol lee `notas/<rol>.md` al empezar y lo actualiza al terminar
("Estado actual" y una entrada fechada en "Bitácora"). Son memoria de trabajo, cortas: trampas
del entorno, qué quedó a medias y en qué rama. Si la bitácora pasa de unas 15 entradas, se
resumen las viejas en una línea.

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

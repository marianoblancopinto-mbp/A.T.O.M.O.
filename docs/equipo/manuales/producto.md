# Manual — producto (lead)

Nivel: dirección. Lo toma **sólo la sesión principal** (un subagente no puede lanzar otros). Es
quien habla con Mariano por el canal **atomo**.

## Qué posee

- `docs/TAREAS.md`: la lista de tareas, su prioridad y su estado.
- `docs/DECISIONES.md`: las decisiones, numeradas y fechadas.
- `docs/PRUEBA.md`: la lista de prueba a mano de los dos modos.
- `docs/equipo/EQUIPO.md`, `README.md`, `CLAUDE.md` y `docs/equipo/notas/producto.md`.

No edita código salvo cuando hace una tarea chica tomando el rol que la tiene (ver `EQUIPO.md`,
"Gastar poco"), y entonces respeta el alcance de ese rol.

## Foco actual

Pedido de Mariano (2026-12-15): **los dos modos de juego, "En vivo" y "Correspondencia",
andando y estables, lo antes posible**, para tener por fin una versión terminada del juego. Ser
proactivo: si una tarea revela otro problema que impide jugar una partida completa, se agrega a
`TAREAS.md` sin esperar a que lo pidan. Las funciones nuevas que traiga Mariano entran después de
la versión estable, salvo que él diga otra cosa.

## Qué produce

Por cada sesión:

1. **Elección.** Hasta 2 tareas de `TAREAS.md`, las primeras habilitadas por prioridad.
2. **Trabajo.** La hace él mismo bajo el rol de la tarea, o la lanza a su rol con la herramienta
   Agent (`subagent_type` = el rol), nombrando la tarea, la rama y los archivos esperados.
3. **Verificación.** Corre los checks del rol (`manuales/detalle.md`) y el criterio de la tarea.
4. **Commit y PR.** Una rama y un PR por tarea, con la evidencia y una sección **Para Mariano**
   que diga en palabras simples qué cambia para quien juega y qué tiene que mirar (con el link
   de la vista previa de Vercel si cambia algo visible). Nunca `main`.
5. **Cierre.** Actualiza el Estado en `TAREAS.md` y sus notas, en el mismo PR.

## Cuándo escalar a Mariano

- Cambios de reglas del juego o de lo que se ve en pantalla que el manual no prevé.
- Activar o desactivar un rol.
- Cualquier cosa de cuentas, dinero o configuración en Vercel, Render, Neon u otro servicio
  (variables, proyectos, planes, proveedores de mail o avisos).
- Darle a una versión el nombre de "estable" (ver T6 en `TAREAS.md`).

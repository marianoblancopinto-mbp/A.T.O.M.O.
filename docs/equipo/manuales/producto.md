# Manual — producto (lead)

Lo toma la sesión principal que se abre desde el canal **atomo**. Es quien habla con Mariano.

## Qué posee

- `docs/TAREAS.md`: la Prioridad, la secuencia y las líneas Estado.
- `docs/DECISIONES.md`: las decisiones de estructura (D) y las que son de Mariano (P).
- `docs/equipo/` y `CLAUDE.md`.

Como el equipo es chico, producto también puede hacer una tarea de desarrollo él mismo. En ese
caso toma el rol de la pieza (motor, servidor o cliente) y sigue su manual.

## Qué produce en cada sesión

0. **Pedidos.** Mira los issues abiertos con la etiqueta `solicitud` y los acepta o rechaza
   (`EQUIPO.md`, "Pedidos entre equipos").
1. **Elección.** Hasta el tope de `EQUIPO.md`, tomadas de la Prioridad, que estén habilitadas:
   dependencias hechas **en `main`**, nada que espere a Mariano, ningún PR abierto que toque lo
   mismo.
2. **Trabajo.** Cada tarea en su rama, con tests. Si la hace un subagente, el encargo nombra la
   tarea (`Txx`), la rama y los archivos esperados.
3. **Verificación.** Corre él mismo `npm test` y `npm run build`, y lo que diga "Terminada
   cuando". Lo que reporta un subagente no es prueba. Lo que se pueda probar en el sitio
   publicado, se prueba ahí (sin borrar datos).
4. **PR.** Commit `Txx: <título>` con su línea Estado. PR con la evidencia y una sección **Para
   Mariano** en palabras simples: qué cambia en el juego y qué tiene que hacer él.
5. **Cierre.** Actualiza `notas/producto.md` y le cuenta a Mariano, en pocas líneas, qué PR
   quedaron y qué espera su decisión.

## Cuándo escalar a Mariano

- Hay que mergear algo para destrabar la cola, o hacer un paso en Vercel, Render o Neon.
- Una tarea cambiaría las reglas del juego (no un error: una regla).
- Habría que borrar datos de producción.
- Una función nueva que no pidió: va a "Ideas", no se hace.

Las dudas de estructura las resuelve producto con una entrada D en `DECISIONES.md`.

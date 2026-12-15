# A.T.O.M.O. — Tareas

Objetivo: **los dos modos jugables y estables en el sitio publicado** (`atomo2100.vercel.app`).
Ordenadas por lo que más impide jugar. Producto mantiene este archivo (`docs/equipo/`).

## Estado al 2026-12-15

- **Correspondencia:** anduvo de punta a punta en el sitio el 26/11 (crear, unirse, preturno,
  ataque, defensa, informe). La base responde (`/api/health`: `postgres`, conexión `ok`).
  Pendiente: probar en el sitio que la partida avance sola cuando vence un plazo.
- **En vivo:** en el sitio publicado no se puede crear una partida ("Error al crear la
  partida."). El error es inmediato: el sitio no tiene la dirección del servidor en vivo
  (`VITE_SERVER_URL`), o el servidor de Render no está levantado. Se arregla con un paso de
  Mariano (T05).
- Tests: 58 pasan (50 antes de esta sesión).

## Prioridad

1. T05 — conectar el servidor en vivo (espera a Mariano).
2. T06 — probar correspondencia completa en el sitio, con plazos vencidos (después del merge de T03).
3. T07 — probar en vivo completo en el sitio (después de T05).
4. T09 — que una actualización no rompa las partidas por correspondencia en curso.
5. T08 — no perder el asiento en partidas largas.

## Tareas

### T01 — "OFENSIVA EN CURSO" queda en pantalla después de la batalla
Rol: motor. **Estado:** hecha en el PR del equipo, esperando merge. El aviso al defensor se
borra al resolverse la batalla (defensa a mano, automática o turno vencido). Test:
`async.test.ts`, "el aviso … desaparece cuando la batalla termina" (falla sin el arreglo).

### T02 — mensaje claro cuando el modo en vivo no tiene servidor
Rol: cliente. **Estado:** hecha en el PR del equipo, esperando merge. Sin servidor configurado
dice "El modo en vivo todavía no está disponible en este sitio…"; si el servidor no responde,
explica que puede estar despertando. Test: `src/hooks/liveServer.test.ts`.

### T03 — `?seat` también en correspondencia
Rol: cliente. **Estado:** hecha en el PR del equipo, esperando merge. Permite jugar los dos lados
de una partida en un solo navegador, para probar en el sitio (T06). Test:
`src/hooks/useAsyncGame.test.ts`.

### T04 — los tests corren solos en cada PR
Rol: servidor. **Estado:** hecha en el PR del equipo, esperando merge
(`.github/workflows/tests.yml`: tests, `build`, `build:vercel`).

### T05 — conectar el servidor en vivo
Rol: servidor. **Estado:** bloqueada (espera a Mariano: es un paso en Render y en Vercel).
Pasos (también en el `README.md`, "Deploy"):
1. Render: si ya existe el servicio `atomo-server`, copiar su dirección (algo como
   `atomo-server.onrender.com`). Si no existe: New → Blueprint, elegir este repo (rama `main`).
2. Vercel → proyecto del juego → Settings → Environment Variables: `VITE_SERVER_URL` = esa
   dirección, sin `https://`. Aplicarla a Production y Preview.
3. Volver a desplegar en Vercel (la variable se incrusta al compilar).
**Terminada cuando:** en el sitio se crea una partida "En vivo" y un segundo jugador se une.

### T06 — correspondencia completa en el sitio, con plazos vencidos
Rol: producto (prueba). Depende de T03 en `main`. Partida de prueba con plazo de 10 minutos,
dos asientos (`?seat=1` y `?seat=2`): preturno, ataque, defensa a mano; después dejar vencer un
turno y una defensa y comprobar que la partida avanza sola y que el aviso de T01 desaparece.
**Terminada cuando:** cada paso queda anotado con lo que se vio. La partida de prueba no se borra
sin el sí de Mariano.

### T07 — en vivo completo en el sitio
Rol: producto (prueba). Depende de T05. Dos asientos, del lobby al fin de una ronda con una
batalla; probar también recargar la página en medio de la batalla (reconexión).

### T08 — no perder el asiento en partidas largas
Rol: cliente y servidor. Hoy cada jugador tiene un nombre y un **enlace personal** (una clave
secreta) que abre su asiento en cualquier dispositivo, sin email ni contraseña. Falta: avisar
con más fuerza que hay que guardar ese enlace, y que el anfitrión pueda volver a generar el
enlace de un jugador que lo perdió. Ver P01.

### T09 — las partidas guardadas sobreviven a las actualizaciones
Rol: servidor y motor. Estándar de diseño, regla 13. Las partidas por correspondencia guardan el
estado completo del motor; un cambio de formato podría romper las que están en curso. Agregar
una versión al registro guardado y un test que abra una partida guardada con la versión
anterior.

### T10 — la lista de rutas de la API, con test
Rol: servidor. Estándar, regla 3: un test que falle si las rutas de `http.ts` y la tabla del
`README.md` no coinciden.

### T11 — resultados de referencia del motor
Rol: motor. Estándar, regla 4: una partida con semilla fija, jugada con comandos fijos, cuyo
resultado guardado se compara en un test.

### T12 — lint al día
Rol: cliente (y motor para `shared/`). `npm run lint` tiene 63 errores viejos. Al llegar a cero,
sumarlo a GitHub Actions.

## Ideas (no se hacen sin pedido de Mariano)

- Avisar a cada jugador cuando le toca, por email **opcional** (Mariano, 2026-12-15: el email
  queda opcional, no se le pide a los jugadores por ahora) o con notificaciones del navegador.
- Cuentas con nombre de usuario para ver todas tus partidas desde cualquier dispositivo (P01).
- Que los avisos de correspondencia muestren un resumen de "qué pasó desde tu última visita".

# A.T.O.M.O. — Tareas

Lo mantiene producto (`docs/equipo/EQUIPO.md`). Sin plazos. Cada tarea: ID, rol, por qué, qué
hacer, criterio de terminada y una línea **Estado** (`pendiente`, `en curso (rama)`, `PR #n`,
`hecha`, `bloqueada (motivo)`). Cada tarea está escrita para que una sesión nueva la tome sin
haber estado acá: si algo no alcanza, producto completa la tarea antes de lanzarla.

## Dónde está el juego (2026-12-15)

Dos modos, que se eligen en el lobby:

- **En vivo** (`pace: 'live'`): todos conectados a la vez. Servidor Colyseus en Render
  (`atomo-server.onrender.com`), WebSockets. Servidor autoritativo desde PR #3; la última
  publicación en Render es del 2026-11-26. Probado en navegador con dos jugadores (lobby,
  preturno, ataque, batalla, conquista, fin de turno, recarga). **Sin probar en una partida real
  desde PR #3:** misiones, carrera nuclear (la única forma de ganar), espionaje y tratados. No se
  sabe si `VITE_SERVER_URL` está puesta en Vercel, sin la cual el cliente publicado no encuentra
  el servidor.
- **Correspondencia** (`pace: 'async'`): cada uno juega cuando puede, con plazo por jugada
  (10 min a 48 h). API `/api` en Vercel + Postgres (Neon), combate comprometido de 3 cartas.
  Según la sesión del 2026-11-26 funciona en producción (`atomo2100.vercel.app`). **Sin probar en
  producción:** que el juego actúe solo cuando vence un plazo, y avisos que quedan en pantalla
  después de una batalla. Los plazos se aplican sólo cuando alguien abre la partida: si nadie la
  abre, no avanza, y el jugador de turno no se entera de que le toca (T8).

Base técnica: 50 tests pasan, `tsc -b` limpio, ESLint con 61 errores heredados, sin chequeos
automáticos en los PR.

## Prioridad

Pedido de Mariano (2026-12-15): **los dos modos andando y estables, lo antes posible**, para
tener una versión terminada del juego. Orden, de lo más chico y barato a lo más grande:

1. **T1** (servidor): chequeos automáticos en cada PR. Todo lo demás se apoya en el tilde verde.
2. **T2** (servidor): confirmar que los dos modos publicados responden.
3. **T3** (motor): una partida completa hasta la victoria, en los dos modos, como test.
4. **T4** (cliente): avisos que quedan en pantalla después de una batalla.
5. **T5** (producto, con Mariano): prueba a mano de los dos modos con `docs/PRUEBA.md`.
6. **T6** (producto): versión estable.
7. **T7** (cliente): limpiar los errores de ESLint. Puede ir en paralelo desde T4.
8. **T8** (servidor y cliente): avisar al jugador de Correspondencia cuando le toca. Necesita una
   decisión de Mariano.
9. **T9** (servidor): el contrato de la API escrito y probado (estándar, regla 3).

10. **T10** (cliente): mensaje claro cuando En vivo no tiene servidor. PR #9.
11. **T11** (cliente): `?seat` también en Correspondencia, para probar los dos lados en un navegador. PR #9.
12. **T12** (cliente y servidor): países del mapa elegibles con teclado, y una ronda completa de
    Correspondencia probada contra el servicio. Terminada (PR #10, vista en el sitio).

Lo que T2, T3, T4 o T5 encuentren roto que impida terminar una partida entra arriba de T6 como
tarea nueva (T10, T11…), con el mismo formato.

## Tareas

### T1 — Chequeos automáticos en cada PR
- **Rol:** servidor.
- **Por qué:** estándar de diseño, regla 7. Hoy nada corre los tests en un PR, y el merge es de
  Mariano, que no lee código: el tilde verde es su señal.
- **Qué:** `.github/workflows/verificar.yml` que en cada PR y en cada push a `main`, con Node 22,
  corra `npm ci`, `npx tsc -b`, `npm test`, `npm run build` y `npm run build:vercel`. ESLint queda
  afuera hasta T7. Nada de secretos: la API se prueba en memoria y con PGlite, como ya hacen los
  tests.
- **Terminada cuando:** el PR de esta tarea muestra el chequeo en verde; un test roto a propósito
  en una rama aparte lo pone en rojo (link en el PR, y esa rama se borra después).
- **Estado:** terminada. PR #9 (`.github/workflows/verificar.yml`, en verde). Prueba en rojo
  (2026-12-15): PR #11, un test roto a propósito, falló en el paso de tests
  (https://github.com/marianoblancopinto-mbp/A.T.O.M.O./actions/runs/49455019467). PR #11 cerrado;
  la rama `claude/prueba-chequeo-rojo` la tiene que borrar Mariano (la sesión no puede).

### T2 — Los dos modos publicados responden
- **Rol:** servidor (sólo lectura; no cambia código salvo que encuentre un error del repo).
- **Por qué:** antes de arreglar nada hay que saber qué está caído. No se sabe si el cliente
  publicado encuentra al servidor en vivo.
- **Qué:**
  1. `GET https://atomo-server.onrender.com/health` (puede tardar ~50 s si está dormido).
  2. `GET https://atomo2100.vercel.app/api/health`: tiene que decir que hay base y que responde.
  3. Bajar `https://atomo2100.vercel.app/` y su JS principal, y buscar en el JS el host de Render.
     Si no está, `VITE_SERVER_URL` falta en Vercel y el modo En vivo no anda publicado.
  4. Con `gh api repos/marianoblancopinto-mbp/a.t.o.m.o./deployments` y los estados de los
     commits: hay dos proyectos de Vercel (`atomo2100` y `atomov2`) y además un proyecto de
     Netlify (`atomo2100`, aunque PR #5 sacó `netlify.toml`) que publican cada push o PR.
     Confirmar cuál se usa y proponerle a Mariano apagar los otros.
  5. Si la red de la sesión no llega a esos sitios, no buscar otro camino: producto le pide a
     Mariano que los habilite en el entorno o que abra él esas tres direcciones y le pase qué ve.
- **Terminada cuando:** el reporte (en `notas/servidor.md` y en un mensaje de producto a Mariano)
  dice, para cada punto, qué respondió; y si falta algo de configuración, qué tiene que hacer
  Mariano y dónde, en pasos simples (por ejemplo: agregar `VITE_SERVER_URL` en Vercel y volver a
  publicar; apagar los proyectos de Vercel o Netlify que no se usan).
- **Estado:** en curso. 2026-12-15: `/api/health` responde `postgres`, conexión `ok`. En el
  sitio publicado, crear una partida En vivo falla al instante ("Error al crear la partida."), lo
  que apunta a que falta `VITE_SERVER_URL` en Vercel. La red de la sesión no llega a Render ni al
  JS del sitio desde la terminal: los pasos 1, 3 y 4 esperan a Mariano. Después del PR #9 el sitio
  lo confirma: "El modo en vivo todavía no está disponible en este sitio: falta conectar su
  servidor." Correspondencia publicada anda: partida `c3h5m275a` (2026-12-15), el preturno y un
  turno vencieron solos y la partida siguió.
  2026-12-16: con el sí de Mariano, se agregó `VITE_SERVER_URL=atomo-server.onrender.com` en
  Vercel (`atomo2100`, producción y previews) y se volvió a publicar; el servicio `atomo-server`
  de Render ya existía. Falta probar En vivo de punta a punta en el sitio.

### T3 — Una partida completa hasta la victoria, en los dos modos
- **Rol:** motor.
- **Por qué:** la carrera nuclear es la única forma de ganar y, igual que misiones, espionaje y
  tratados, no se probó en una partida real desde PR #3. Un test que juega una partida entera por
  comandos dice si el juego se puede terminar, sin abrir el navegador. Con una semilla fija sirve
  además de resultado de referencia (estándar, regla 4).
- **Qué:** en `shared/src/engine/partida.test.ts`, con semilla fija y 2 jugadores, armar el estado
  necesario y llevar una partida por comandos (`shared/src/engine/commands.ts`) por: producción,
  ataque y batalla, una misión, una red de espionaje y un espionaje, un tratado propuesto y
  aceptado, diseño nuclear, extracción de mineral, silo, combustible, despliegue y victoria
  (`SET_ENDGAME_CHOICE`). Una vez con `pace: 'live'` y otra con `pace: 'async'` (en async, con
  combate comprometido y dejando vencer al menos un plazo). Comprobar también que la vista de
  cada jugador (`engine/view.ts`) no muestra lo privado del otro en ningún paso. Si algo no se
  puede completar, es un error: arreglarlo si contradice el manual del juego (texto en
  `src/components/shared/modals/RulesModal.tsx`), o pararse y reportarlo si la duda es de reglas.
- **Terminada cuando:** el test pasa en los dos modos y llega a un ganador; cada arreglo está
  explicado en el PR con la línea del manual que respeta.
- **Estado:** terminada (PR #12, `shared/src/engine/partida.test.ts`). Llega a la victoria en los
  dos modos sin arreglar nada del motor. En Correspondencia la batalla sigue el esquema de T17 (la
  ofensiva queda pendiente con su plazo y el defensor la responde por su id). Salieron dos dudas de
  reglas: el país del diseño nuclear (resuelto en T22a) y dónde se arma la red de espionaje (el
  manual dice cualquier país propio, hasta 4; el motor acepta 4 sedes fijas).

### T4 — Avisos que quedan en pantalla después de una batalla
- **Rol:** cliente.
- **Por qué:** la sesión del 2026-11-26 vio avisos que no se van al terminar una batalla. Molesta
  en los dos modos y tapa el mapa.
- **Qué:** reproducirlo en local (`npm run server`, `npm run api`, `npm run dev`; dos pestañas con
  `?seat=1` y `?seat=2`), en En vivo y en Correspondencia, atacando hasta terminar una batalla.
  Mirar `src/components/game/Announcements.tsx`, `src/ui/ToastHost.tsx`, `CommittedBattle.tsx`,
  `BattleReportView.tsx` y `dismissNotification` en `src/context/GameContext.tsx`. Arreglar para
  que cada aviso se cierre solo o con un botón, y que uno cerrado no vuelva al recibir la vista
  siguiente. Si la causa está en lo que manda el servidor, pararse y reportarlo (es del motor).
- **Terminada cuando:** capturas antes y después en el PR, de los dos modos; ningún error nuevo de
  ESLint en los archivos tocados.
- **Estado:** PR #9, en parte. La causa de "OFENSIVA EN CURSO" estaba en el motor: el aviso al
  defensor quedaba en la lista después de resolverse la batalla. Ahora se borra al cerrarla (a
  mano, por defensa automática o por turno vencido), con test. Faltan las capturas y revisar el
  modo En vivo en el navegador (no hay navegador local en la nube: se prueba publicado, T5).

### T5 — Prueba a mano de los dos modos
- **Rol:** producto, con Mariano.
- **Depende de:** T2 (que los dos modos respondan). Mejor después de T3 y T4.
- **Por qué:** los tests no ven todo; Mariano quiere probar el juego en su forma estable.
- **Qué:** con la lista `docs/PRUEBA.md`, una partida de cada modo en la versión publicada (o en la
  vista previa del PR, si hay uno abierto que la cambie). La juega Mariano, solo con dos
  navegadores o con alguien más. Si la red de la sesión llega a los sitios, producto puede hacer
  antes una pasada propia con dos pestañas. Cada cosa que falle es una tarea nueva arriba de T6.
- **Terminada cuando:** cada línea de `docs/PRUEBA.md` tiene "anda" o un número de tarea.
- **Estado:** pendiente

### T6 — Versión estable
- **Rol:** producto.
- **Depende de:** T1 a T5, y las tareas nuevas que hayan salido de ellas.
- **Qué:** cuando la lista de `docs/PRUEBA.md` pasa entera en los dos modos, proponerle a Mariano
  marcar la versión: una etiqueta `v1.0` en `main` (la crea Mariano o producto con su OK) y una
  línea en `README.md` que diga qué incluye. Desde ahí, las funciones nuevas que pida Mariano
  entran a esta lista.
- **Terminada cuando:** Mariano dijo que sí y la etiqueta existe.
- **Estado:** pendiente

### T7 — Limpiar los errores de ESLint
- **Rol:** cliente.
- **Por qué:** 61 errores heredados (2026-12-15); varios de `react-hooks` pueden ser fallas reales
  (avisos o estados que no se actualizan). Con la lista limpia, T1 puede sumar ESLint al chequeo.
- **Qué:** arreglar los errores de `src/` sin cambiar lo que se ve; los que sean de otra carpeta se
  reportan a su rol. Si arreglar uno cambia el comportamiento, se describe en el PR. Al final,
  pedirle a servidor (vía producto) que sume `npx eslint .` al chequeo de T1.
- **Terminada cuando:** `npx eslint .` sin errores, `npm test` y `npm run build` verdes, y una
  partida de prueba local en los dos modos sin cambios visibles.
- **Estado:** pendiente

### T8 — Avisar al jugador de Correspondencia cuando le toca
- **Rol:** producto primero (propuesta), después servidor y cliente.
- **Por qué:** en Correspondencia los plazos sólo se aplican cuando alguien abre la partida, y
  nadie se entera de que le toca. Sin aviso, una partida real se queda quieta. La sesión del
  2026-11-26 lo sugirió.
- **Qué:** primero una propuesta de una página para Mariano, con dos o tres opciones y lo que
  cuesta cada una en mantenimiento y dinero (por ejemplo: mail con un proveedor con plan gratis,
  avisos del navegador, una tarea programada de Vercel que aplique plazos vencidos). Se decide con
  Mariano y queda en `docs/DECISIONES.md`. Después, la tarea se parte por rol. Las cuentas o
  claves de un proveedor las crea Mariano.
- **Terminada cuando:** el jugador al que le toca recibe el aviso en una partida de prueba
  publicada.
- **Estado:** pendiente (espera la decisión de Mariano)

### T9 — El contrato de la API escrito y probado
- **Rol:** servidor.
- **Por qué:** estándar de diseño, regla 3. El protocolo en vivo está en el README y las rutas
  `/api` en el comentario de `server/src/async/http.ts`, pero ningún test compara la lista con el
  código.
- **Qué:** `docs/API.md` con los mensajes en vivo y las rutas `/api` (entrada, salida y errores),
  y un test en `server/` que falle si una ruta o un mensaje del código no está en la lista o al
  revés. El README apunta a `docs/API.md` en lugar de repetir la tabla.
- **Terminada cuando:** el test pasa, y agregar una ruta de mentira sin documentarla lo pone en
  rojo.
- **Estado:** pendiente

### T10 — Mensaje claro cuando En vivo no tiene servidor
- **Rol:** cliente. Salió de T2.
- **Por qué:** sin `VITE_SERVER_URL`, el sitio publicado intentaba conectarse a la computadora del
  propio jugador y mostraba "Error al crear la partida.", que no dice nada.
- **Qué:** `src/hooks/liveServer.ts` decide la dirección; si falta, el lobby dice que En vivo
  todavía no está conectado y sugiere Correspondencia; si el servidor no responde, explica que
  puede estar despertando.
- **Terminada cuando:** tests en `src/hooks/liveServer.test.ts` y el mensaje visto en el sitio.
- **Estado:** terminada. PR #9; el mensaje se ve en el sitio publicado (2026-12-15).

### T11 — `?seat` también en Correspondencia
- **Rol:** cliente. Salió de T5.
- **Por qué:** para probar una partida por Correspondencia en el sitio hace falta jugar los dos
  lados, y en un mismo navegador los dos asientos se pisaban.
- **Qué:** `?seat=X` separa el almacenamiento de cada pestaña, como en En vivo. Sin `?seat` las
  claves no cambian.
- **Terminada cuando:** test en `src/hooks/useAsyncGame.test.ts` y una partida de prueba en el
  sitio con dos pestañas.
- **Estado:** terminada. PR #9; partida de prueba `c3h5m275a` en el sitio con `?seat=1` y
  `?seat=2` (2026-12-15).

### T12 — Países del mapa elegibles con teclado, y una ronda completa probada en el servicio
- **Rol:** cliente (mapa) y servidor (test). Salió de T5.
- **Por qué:** en la pasada por el sitio, el navegador de pruebas no podía elegir un país: en el
  mapa los países no tenían nombre ni se podían alcanzar con el teclado, así que tampoco un lector
  de pantalla. Sin eso no se puede probar un ataque en el sitio de forma automática.
- **Qué:** en `src/components/game/MapRender.tsx` cada país es un botón con su nombre, que se
  elige con clic, Enter o espacio. En `server/src/async/service.test.ts`, una ronda completa por
  el servicio (memoria y Postgres): ataque, defensa a mano (el aviso "OFENSIVA EN CURSO" se va),
  defensa vencida (defiende el sistema) y turno vencido (pasa al otro).
- **Terminada cuando:** el test pasa, y en el sitio se juega un ataque eligiendo el país.
- **Estado:** terminada (PR #10). En el sitio, partida `c86abjvmg` (plazo 10 min): ataque eligiendo el
  país, defensa a mano (aparece el informe y el aviso "OFENSIVA EN CURSO" se va) y defensa vencida
  (el sistema defiende solo y el turno sigue).

### T13 — Cuentas con alias y PIN
- **Rol:** servidor y cliente. Pedido de Mariano (D11).
- **Por qué:** después de una partida de prueba, Mariano pidió un esquema tipo usuario y
  contraseña sin datos del jugador: un alias y un PIN, con una pantalla para crear la cuenta y otra
  para iniciar sesión, y que al abrir el navegador nadie quede adentro solo.
- **Qué:** cuentas en `atomo_accounts` (alias único sin importar mayúsculas, acentos ni espacios;
  del PIN sólo se guarda la huella con sal). `POST /api/accounts`, `POST /api/sessions`,
  `GET /api/me` (la cuenta y sus partidas). Crear y unirse a Correspondencia piden la sesión; el
  nombre en la partida es el alias; la misma cuenta desde otro dispositivo vuelve a su asiento
  aunque la partida haya empezado. La sesión y los asientos se guardan en `sessionStorage`: duran
  lo que la pestaña. Los enlaces personales siguen andando; los asientos de antes no tienen
  cuenta y entran sólo por enlace.
- **Terminada cuando:** tests en `server/src/async/service.test.ts` (alias repetido, PIN inválido,
  sin sesión, inicio de sesión, volver al asiento, cuenta nueva con la partida empezada, cerrar
  sesión) y la entrada probada en el sitio.
- **Estado:** terminada (PR #15).

### T14 — Inventario ordenado por tipo
- **Rol:** cliente. Pedido de Mariano (2026-12-16): "está como todo suelto ahora… las tecnologías
  por tipo de tecnología… manufacturas, alimentos… Lo mismo con materias primas."
- **Qué:** en el inventario, suministros y tecnologías agrupados en Alimentos, Manufacturas y
  Energía; las materias primas, según el suministro para el que sirven. Dentro de cada grupo, por
  nombre. Los catálogos de Materias primas y Tecnologías, igual. El menú lateral no se toca.
- **Estado:** terminada (PR #16).

### T15 — Ver el mapa durante la fase de producción
- **Rol:** cliente. Pedido de Mariano (2026-12-16): "la ventana de producción sea como una cosa que
  uno puede minimizar y maximizar… ver el mapa completo. Uno puede hacer clic en los países y ver
  qué recursos tiene".
- **Qué:** "Ver mapa" en la ventana de producción la minimiza a una franja sobre el mapa (listos,
  Producir suministros, Estoy listo, Volver a producción). Con el mapa libre, tocar un país abre su
  panel con recursos. En cada ronda nueva la ventana vuelve a abrirse.
- **Estado:** terminada (PR #17).

### T16 — El anfitrión termina la partida para todos
- **Rol:** servidor y cliente. Pedido de Mariano (2026-12-16): "en la parte de comandos del
  anfitrión la posibilidad de terminar la partida entera, así no queda atrapado en el link".
- **Qué:** `POST /api/games/:id/end` (sólo anfitrión): en la sala la cancela, en juego es
  `END_GAME`. En la sala: "Volver al menú" para todos y "Cancelar partida" para el anfitrión. En
  el juego, "Terminar la partida para todos" con confirmación. Abrir una partida cancelada vuelve
  al menú con un aviso, en vez de quedarse cargando.
- **Estado:** hecho (PR #18).

### T17 — Correspondencia: varios ataques en un mismo turno
- **Rol:** motor y cliente. Pedido de Mariano (2026-12-16): "si yo estoy jugando mi turno y sé que
  la persona no me va a contestar hasta dentro de varias horas, quiero poder lanzarle varios
  ataques y que después lo responda todos él".
- **Qué:** al comprometer sus 3 cartas contra un jugador, la ofensiva pasa a
  `state.pendingDefenses` con su propio plazo (`defenseDeadlineAt` = ahora + tiempo de turno) y el
  atacante sigue jugando: su reloj no se pausa. El defensor responde cada una por su `battleId`,
  en cualquier orden y aunque no sea su turno; si no responde, se defiende sola al vencer su plazo.
  Un país con una ofensiva pendiente no puede ser origen ni blanco de otra. Si el frente cambió de
  dueño antes de resolverse, la ofensiva se anula. Expulsar a un jugador anula las suyas. En vivo
  no cambia.
- **Estado:** hecho (PR #19).

### T18 — Instalar el juego como programa
- **Rol:** cliente. Pedido de Mariano (2026-12-16): usar el juego "tanto desde la web como quizás
  desde una aplicación que uno puede tener en la computadora, como un programa". Se acordó hacer
  el sitio instalable (no una aplicación de escritorio aparte).
- **Qué:** `public/manifest.webmanifest`, íconos en `public/icons/` y un service worker mínimo
  (`public/sw.js`) que no guarda nada en caché: la API y el juego salen siempre de la red; sin
  conexión muestra un aviso. Chrome y Edge ofrecen "Instalar A.T.O.M.O." y se abre en su propia
  ventana con su ícono. El título de la pestaña pasa de "teg" a "A.T.O.M.O.".
- **Estado:** hecho (PR #20).

### T19 — Pantalla de inicio sin texto de más
- **Rol:** cliente. Pedido de Mariano (2026-12-16): sacar "Guerra fría · año 2100" y los textos
  debajo de En vivo y Correspondencia, "dejá solamente átomo". Queda como principio (D12).
- **Qué:** en `Lobby.tsx` se van la frase de ambiente (entrada e inicio) y los textos de ayuda de
  las opciones (En vivo, Correspondencia, Iniciar sesión, Crear cuenta). El aviso de privacidad
  queda en una línea: "No uses tu nombre real ni datos personales."
- **Estado:** hecho (PR #21).

### T20 — Cuenta Dev y partidas contra IAs
- **Rol:** motor, servidor y cliente. Pedido de Mariano (2026-12-16): una cuenta "Dev" con PIN 0000
  para jugar solo contra 2 o 3 IAs que operan solas, eligiendo cuántas, "sin saber lo que ellos
  piensan". Y aprovechar para hacer un buen algoritmo de IA reutilizable en otras partes del juego.
- **Qué:** `shared/src/engine/bot.ts` (ver README, "Jugadores de IA"): defiende, juega batallas en
  vivo y comprometidas, evalúa y propone tratados, produce, corre la carrera nuclear y ataca donde
  una simulación le da buenas chances; personalidad fija por asiento. Decide con su vista, sin
  trampa. En el servidor: la cuenta Dev se crea sola al entrar con Dev y 0000 (nadie más puede
  tomar ese alias); `POST /api/games` con `bots` (1 a 7, sólo Dev) sienta esas IAs y arranca ya;
  las IAs juegan en el mismo pedido de cada jugada y al consultar. En la pantalla, Dev elige
  cuántas IAs.
- **Estado:** hecho (PR #22).

### T21 — Celular: mapa que se mueve y menú en producción
- **Rol:** cliente. Reporte de Mariano (2026-12-17), jugando en el celular: el mapa no se puede mover
  de lado a lado, y en la fase de producción no se llega al menú (ni a las misiones).
- **Qué:** el mapa se arrastra con un dedo, se agranda pellizcando (o con la rueda en la compu); en
  un celular vertical arranca agrandado. Un arrastre no selecciona país; un toque sí. El botón Menú
  queda por encima de la franja de producción, y la ventana de producción trae su propio Menú en
  pantallas chicas.
- **Causa:** el mapa era un dibujo fijo que se achicaba al ancho de la pantalla; el botón Menú estaba
  en la misma capa que la franja de producción (que lo tapaba) y debajo de la ventana de producción.
  Nadie lo había probado en tamaño celular.
- **Estado:** hecho (PR #23).

### T22 — Arreglos de la primera revisión de interfaz
- **Rol:** motor y cliente. Mariano (2026-12-17) eligió todos los hallazgos de la revisión semanal
  menos el 6 (los colores quedan como están), y sumó: que cada jugador vea claro qué color es.
- **Qué (un PR cada uno):** (a) el aviso de diseño nuclear sólo le llega a quien lo hizo; (b) en el
  celular, barra con turno, plazo y Terminar turno; (c) avisos de a uno, pérdidas propias en rojo;
  (d) producción en celular en una columna con pestañas; (e) batallas: menos texto y las ventajas a
  la vista; (f) menos texto en producción, ataque y defensa; (g) marca del color propio.
- **Estado:** hecho: (a) PR #24, (b) #25, (g) #26, (c) #27, (d) #28, (f) #29, (e) #30.

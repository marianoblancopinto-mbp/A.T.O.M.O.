# A.T.O.M.O. — Decisiones

Lo mantiene producto. Cada decisión tiene número, fecha, quién y por qué. Una decisión no se
reescribe: se reemplaza con otra nueva que lo diga ("reemplaza a D3"). Las D1 a D6 se escribieron
el 2026-12-15 a partir de los PR #1 a #7, para dejar por escrito lo que ya estaba hecho.

- **D1 (2026-08-30, PR #1).** Monorepo con tres paquetes: `shared` (motor y datos), `server` y el
  cliente en la raíz (`src/`). El cliente y el servidor comparten el motor por `@atomo/shared`;
  eso no rompe la separación, porque el cliente sólo muestra la vista que le manda el servidor.
- **D2 (2026-11-24, PR #3).** El servidor es la única autoridad: identidad por token, comandos
  validados, azar en el servidor y una vista filtrada por jugador (`engine/view.ts`). El plan
  anterior con Supabase (`.agent/workflows/refactor-tegmap.md`) queda descartado; ese archivo es
  historia.
- **D3 (2026-11-24, PR #3).** El defensor ve la carta del atacante en el modo En vivo. Queda como
  bandera `REVEAL_ATTACKER_CARD_TO_DEFENDER` para revisarlo con las reglas.
- **D4 (2026-11-24, PR #5).** Dónde corre cada pieza: el cliente en Vercel; el servidor En vivo en
  Render, porque necesita un proceso que mantenga WebSockets abiertos y las funciones de Vercel no
  lo permiten. Con Render gratis el servidor se duerme a los ~15 min. Cambiar de hosting es
  cambiar el adaptador (`GameRoom.ts`), no la lógica (`session.ts` y el motor).
- **D5 (2026-11-25, PR #6).** Segundo modo, **Correspondencia**: plazo por jugada, partida
  guardada en Postgres, API HTTP como función de Vercel, combate comprometido de 3 cartas. Base de
  datos (estándar, regla 9): hace falta porque la partida tiene que vivir días sin que nadie esté
  conectado. Los plazos se aplican al consultar o jugar, sin cron ni proceso aparte, para no
  sumar piezas.
- **D6 (2026-11-26, PR #7).** `/api/health` informa si hay base y si responde; la API acepta los
  nombres de variable que ponen las integraciones de Vercel (`STORAGE_DATABASE_URL` y parecidos).
- **D7 (2026-12-14, Mariano).** *"let's not waste time on windows/linux cross compatibility at the
  very start of the project, we will work on it only if the platform is launched to actual
  users."*
- **D8 (2026-12-15, Iris).** Equipo de roles: producto (lead), motor, servidor y cliente, todos
  activos (`docs/equipo/EQUIPO.md`). Sigue el estándar de diseño común
  (`docs/equipo/ESTANDAR-DISENO.md`). Foco pedido por Mariano: los dos modos andando y estables.
- **D9 (2026-12-15, Mariano).** Sobre T8: el email para avisar el turno queda **opcional**; por
  ahora no se le pide a los jugadores. Preguntó además si conviene que cada jugador tenga un nombre
  de usuario para reconocerlo en partidas largas. Hoy cada jugador ya tiene un nombre y un enlace
  personal secreto que abre su asiento en cualquier dispositivo, sin email ni contraseña. Propuesta
  de producto (sin decidir): mantener eso, sumar que el anfitrión pueda generar un enlace nuevo para
  quien lo pierda, y dejar cuentas con usuario para cuando los jugadores lo pidan.
- **D10 (2026-12-15, Mariano).** A la pregunta de si el lead puede mergear sus PRs solo, una vez que
  pasan los chequeos: *"Yes, from now on"*. El lead mergea sin pedir permiso, con una rama y un PR
  por arreglo, y le cuenta a Mariano qué mergeó. Lo que está fuera del repo (Vercel, Render, la
  base de datos) sigue necesitando su palabra. El estándar común (regla 7) no se toca desde acá.
- **D11 (2026-12-16, Mariano).** Después de una partida de prueba por Correspondencia: *"lo más
  fácil va a ser hacer un esquema tipo por usuarios y contraseñas, pero que no sean usuarios y
  contraseñas. Siempre va a ser un alias y pongámosle un pin… si vos pones bien el alias y el pin,
  puedes entrar en el asiento que estaba ocupando ese jugador en tal o cual partida."* Que se lo
  puedan robar no es un riesgo por ahora. Y después: *"no sé por qué está poniéndose como default
  cuando uno entra a un navegador, como que ya se inicializa su usuario. No hagas eso… una parte
  para crear una cuenta. Una parte para iniciar sesión y listo. Acordate, simplemente un alias y un
  pin, nada más."* Cuentas con alias y PIN (T13); la sesión dura lo que la pestaña; los enlaces
  personales siguen andando. Reemplaza la propuesta de D9.
- **D12 (2026-12-16, Mariano).** Principio de diseño, después de pedir que la pantalla de inicio
  muestre sólo "A.T.O.M.O.": *"siempre terminan haciendo lo mismo ustedes. Ponen demasiado texto,
  que no agrega nada."* Regla para todos los roles: sin textos de ayuda redundantes, subtítulos ni
  frases de ambiente; la etiqueta pelada alcanza. Sólo queda el texto que cambia lo que el jugador
  hace (un dato, un aviso, un error). Está en `CLAUDE.md` y en el manual de detalle (cliente).
- **D13 (2026-12-16, Mariano).** *"quiero que crees un usuario que se llame dev… que la contraseña
  sea 0000 y cuando yo ingreso desde ese usuario puedo correr partidas a un jugador… contra dos o tres
  IAs y ver cómo evoluciona todo… no quiero controlar lo que hacen las IAs, quiero controlar cómo es
  la perspectiva de un solo jugador"*; *"déjame seleccionar contra la cantidad de IAs"*; y que sirva
  como base de IA para otras partes del juego. IAs por reglas, sin servicios pagos, que deciden con
  la vista de su jugador. Las partidas contra IAs corren en Correspondencia (las IAs responden al
  instante). Por ahora sólo la cuenta Dev las crea (T20).
- **D14 (2026-12-17, Ada e Iris).** El equipo pasa a la plantilla de Ada: producto es el experto
  de producto y lead, se suma un experto técnico (`tecnico`, responde a Iris) y motor, servidor y
  cliente quedan como especialistas bajo él. Se agrega a los dos expertos el control de usabilidad
  que pidió Mariano el 2026-12-17: ergonomía desde la primera versión, prueba en un teléfono real y
  revisar la app entera después de cada tarea.

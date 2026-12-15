# A.T.O.M.O. — Decisiones

Decisiones de estructura (D) y preguntas que son de Mariano (P). Una decisión aceptada no se
reescribe: se reemplaza con otra que la cite.

## D01 — Equipo chico (2026-12-15)
Un lead (producto) y tres roles de desarrollo, uno por pieza (motor, servidor, cliente). No hay
ingeniería conceptual ni básica como en SDC: el juego ya tiene su estructura y producto anota acá
las decisiones nuevas. Detalle en `docs/equipo/EQUIPO.md`.

## D02 — Plataformas (2026-12-14)
Regla de Mariano para todos los equipos, en sus palabras: *"let's not waste time on
windows/linux cross compatibility at the very start of the project, we will work on it only if
the platform is launched to actual users."*

## D03 — Por qué hay servidor y base de datos (registro de lo que ya existía)
Estándar de diseño, regla 9: cada pieza pesada necesita su motivo escrito.
- **Servidor en vivo (Colyseus en Render):** el modo en vivo necesita conexiones abiertas
  (WebSockets) y un proceso que no se apague; las funciones de Vercel no lo permiten.
- **Postgres (Neon):** en correspondencia la partida dura días y nadie está conectado; tiene que
  vivir en un lugar compartido. Los plazos se aplican al consultar, así que no hace falta un
  proceso ni un cron.

## D04 — Cómo cumple el estándar de diseño (2026-12-15)
El estándar vive en `marianoblancopinto-mbp/taller` (`ESTANDAR-DISENO.md`); acá sólo se apunta a
él. Estado contra sus reglas:
- Cumple: 1 (motor separado de la pantalla, con tests), 2 (la base es el único lugar que guarda
  partidas, con tests sobre memoria y PGlite), 5 (este archivo), 6 (`DATABASE_URL`), 7 (desde
  T04), 8 (`README.md`), 9 (D03), 10 (D02), 11 (Vercel despliega desde `main`), 12 (cada asiento
  tiene su clave).
- Falta: 3 (T10), 4 (T11), 13 (T09).
- La regla 14 no aplica todavía (D02).
Ningún chequeo de lint en las acciones hasta T12.

## P01 — Identidad de los jugadores en partidas largas (abierta)
Mariano (2026-12-15) preguntó si conviene que cada jugador tenga un nombre de usuario para
reconocerlo y retomar partidas a lo largo de días. Hoy ya existe un nombre por partida y un
enlace personal secreto por jugador, sin email ni contraseña. Propuesta de producto: mantener
eso, sumar T08 (recuperar el enlace) y dejar cuentas con usuario para cuando haya jugadores que
lo pidan. Espera su respuesta.

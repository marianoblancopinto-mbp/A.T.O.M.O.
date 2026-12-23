# Notas — cliente

## Estado actual
- T10 y T11 terminadas (PR #9, vistas en el sitio). T12 (mapa con teclado) terminada (PR #10, vista en el sitio).

## A tener en cuenta
- `npx eslint .` da 61 errores heredados (2026-12-15), varios de `react-hooks`. No se suman
  errores nuevos; limpiarlos es T7.
- Para probar con varios jugadores en un navegador: pestañas con `?seat=1`, `?seat=2`.
- `?seat` sirve en los dos modos desde T11.
- En la nube no hay navegador local: la pantalla se prueba en el sitio con el navegador remoto.
- El navegador remoto elige elementos por su nombre accesible: lo que no tiene nombre ni rol no se puede tocar. Desde T12 cada país del mapa es un botón con su nombre.

## Bitácora
- 2026-12-15 — claude/project-thread-y11gnv — se crea el rol.
- 2026-12-15 — claude/project-thread-fifihu — T10 (mensaje de En vivo sin servidor) y T11 (`?seat` en Correspondencia), PR #9.
- 2026-12-15 — claude/project-thread-fifihu — T12: países del mapa con rol de botón, nombre y teclado.
- 2026-12-16 — claude/project-thread-fifihu — T13: pantalla de entrada (iniciar sesión / crear cuenta) en `Lobby.tsx`, `useAccount.ts`; Correspondencia pasa a `sessionStorage` (no entra solo al abrir el navegador); «Tus partidas» viene del servidor.
- 2026-12-16 — claude/project-thread-fifihu — T14: inventario y catálogos agrupados por tipo de suministro.
- 2026-12-16 — claude/project-thread-fifihu — T15: ventana de producción minimizable (`ProductionBar`, clase `.production-bar`).
- 2026-12-16 — claude/project-thread-fifihu — T16: Volver al menú y Cancelar partida en la sala; partida cancelada vuelve al menú con aviso.
- 2026-12-16 — claude/project-thread-fifihu — T17: `CommittedBattle` responde ofensivas pendientes de a una ("1 de N"); la barra lateral lista las que esperan defensa.
- 2026-12-16 — claude/project-thread-fifihu — T18: sitio instalable (manifest, íconos, `sw.js` sin caché a propósito: no cachear API ni estado de partida).
- 2026-12-16 — claude/project-thread-fifihu — T19: inicio sólo con "A.T.O.M.O."; sin `meta` en las opciones del lobby; principio D12 (poco texto).
- 2026-12-16 — claude/project-thread-fifihu — T20: `useAccount().isDev`; en el inicio, Dev ve un selector "Sin IAs / N IAs"; con IAs se oculta En vivo/Correspondencia y se crea en Correspondencia con plazo de 48 h.
- 2026-12-17 — claude/project-thread-fifihu — T21: `useMapPanZoom` (viewBox por dedo/pellizco/rueda, zoom inicial en vertical); `.game-menu-toggle` sobre `--z-panel`; Menú dentro de la ventana de producción en ≤768 px. Probado en Chromium a 390×844 con toque real.
- 2026-12-17 — claude/project-thread-fifihu — T22b: `TurnBar` (≤768 px): Menú, turno, plazo y Terminar turno arriba del mapa; reemplaza el botón Menú flotante.
- 2026-12-17 — claude/project-thread-fifihu — T22g: `MyColor` (cuadrito + "Vos") en la barra de turno del celular y arriba de la barra lateral con el nombre propio en su color.
- 2026-12-17 — claude/project-thread-fifihu — T22c: en ≤768 px `ToastHost` muestra un aviso por vez (un error de orden tapa a los demás); `toneFor` pinta batallas según el jugador (perder propio = rojo).
- 2026-12-17 — claude/project-thread-fifihu — T22d: `useIsPhone` (≤768 px o ≤500 px de alto); Inventario en celular con pestañas Suministros/Tecnologías/Materias (elegir tecnología pasa a Materias, las compatibles primero); diálogos compactos con poca altura; `toneFor` movido a `toastTone.ts`.
- 2026-12-17 — claude/project-thread-fifihu — T22f: menos texto (D12): producción deja sólo "Durante la ronda ya no se puede producir."; barra de producción sin "tocá un país…"; batalla con una línea de regla; "Tu mano"; sala sin "Compartí el ID…" ni el párrafo de correspondencia.
- 2026-12-17 — claude/project-thread-fifihu — T22e: informe de batalla en texto con el porqué de cada puntaje (`clashWhy`: bonus del ataque, carta que no coincide = 0, terreno); en celular las 3 rondas en fila y cartas chicas (`BattleCard` sin el ID).

- 2026-12-17 (T22g bis): la marca de color propio ya no dice "Vos". Mariano (por voz): sin la palabra, que se entienda de otra manera. Ahora es una ficha redonda del color del jugador, con anillo blanco, brillo de su color y silueta de jugador adentro (`.my-color__token`); en el menú va seguida del nombre en su color. Sin texto en la barra del teléfono.

- 2026-12-17 (T23): en una partida de prueba por correspondencia la producción se cerró antes de que Mariano produjera. Causa: el preturno usa el mismo plazo que cada jugada (el elegido en la sala, hasta "10 minutos (prueba)") y se cierra solo al vencer, pero la ventana de producción no mostraba ese reloj (y la barra del teléfono lo oculta durante la producción). Ahora la ventana muestra "Cierra en …" y la franja minimizada "· cierra en …". Pendiente de Mariano: si la producción debe tener un plazo propio.

## T23 bis — la producción se cerró sola en una partida de 48 h (2026-12-17)

- Mariano confirmó plazo de 48 h, así que no fue el vencimiento. Probé el motor con 48 h: la producción queda abierta.
- Las únicas otras formas de cerrar la producción: todos marcan "Estoy listo", o el anfitrión toca "Forzar inicio".
  "Forzar inicio" cerraba la producción de todos con un toque, sin confirmar, y sin dejar aviso: nadie podía saber qué pasó.
- Arreglo: "Forzar inicio" pide un segundo toque ("¿Cerrar para todos?", se vuelve atrás a los 4 s) y el motor
  avisa a todos "PRETURNO CERRADO · <anfitrión> forzó el inicio de la ronda".
- No pude leer la partida real (sin acceso a la base ni registro de comandos): la causa es la más probable, no confirmada.

## TEMPORAL — "Reabrir producción" (2026-12-17)

- Pedido de Mariano: reabrir la producción en su partida real, que se cerró antes de que produjera.
- No hay acceso a la base, así que se agregó un botón temporal para el anfitrión, en el menú (Control de anfitrión),
  sólo en el año 2100 y sin batallas. Comando REOPEN_PRODUCTION (motor: reopenProduction).
- **Sacarlo** (botón, comando y test) apenas Mariano confirme que produjo.

## T24 — el año del juego se veía un año antes en Argentina (2026-12-17)

- El servidor (Vercel/Render, en UTC) arma la fecha 1/1/2100 a las 00:00 UTC; el teléfono en Argentina (UTC−3) la leía
  con la hora local: 31/12/2099. Por eso "Reabrir producción" (condición año 2100) no aparecía en la partida real,
  y la fecha del menú decía 12/2099.
- Arreglo: motor y cliente usan sólo la fecha en UTC (Date.UTC, getUTCFullYear, getUTCMonth, setUTCMonth).
  Las partidas guardadas no cambian (ya estaban en UTC). Probado con el navegador en hora de Buenos Aires.

## T25 — Fin de ronda esperando defensas (2026-12-20)
- Con `roundPhase === 'RESOLUTION'`: la barra del celular dice "Esperando defensas" o "Falta tu
  defensa"; el menú dice "Fin de ronda" y quiénes defienden. Nadie ve "Terminar turno" ni "Atacar".
- En producción el menú ya no muestra "Tu turno" ni "Terminar turno" (el botón fallaba).

## T26 — Eliminado y victoria por ser el último (2026-12-21)
- El eliminado ve "Eliminado" con "Volver al menú" y "Ver la partida"; no le aparece la producción.
- Victoria del último en pie: "Victoria total" (ganador, con las dos opciones de cierre) o "Ganó X".

## Revisión 21/12 — sin palabras para el color propio (2026-12-21)
- "(vos)" en la lista de producción y en la sala En vivo, y "Tuyo" en el panel del país, se
  cambiaron por la ficha `MyColor` (regla de Mariano: nada de palabras para marcar lo propio).
- Avisos de misiones (regla de Mariano, 21/12): las secundarias son públicas con "Transmisión de X";
  las nucleares (diseño, mineral, silo) y de espionaje sólo para su dueño. Ya era así; quedó un test
  que lo cuida. La alerta global de despliegue nuclear sigue pública (todos tienen que reaccionar).

## Revisión 21/12 — informes, avisos y fin de partida (2026-12-21)
- Lo ya visto se guarda en el servidor: comando `MARK_SEEN` (informes archivados y último aviso
  cerrado, por jugador en `state.seen`). Un informe archivado en el celular no vuelve en la compu.
  Se manda "quieto" (sin borrar ni mostrar errores); el último aviso va agrupado cada 2 s.
- `useBattleReport` (BattleReportView.tsx) se usa una vez en TegMap: mientras hay un informe abierto
  no se muestran avisos y el fin de partida espera. Los avisos de una batalla propia no se muestran
  (ya está el informe o la ventana de batalla en vivo), tampoco el de fin de partida.
- Fin de partida: una sola pantalla "Victoria" / "Ganó X" con el motivo (último en pie o despliegue
  nuclear). El ganador elige "Terminar en paz" o "Arrasar el mapa"; después, "Volver al menú". Sin
  "Terminar turno", "Atacar" ni panel de país con la partida terminada.

## Revisión 21/12 — celular acostado y avisos arriba (2026-12-21)
- Barra de turno, menú lateral y panel de país usan el diseño de celular también con poca altura
  (`(max-width: 768px), (max-height: 500px)`, igual que `useIsPhone`). Antes, 844x390 mostraba el
  de compu con el mapa ilegible.
- En el celular los avisos van arriba, debajo de la barra de turno (antes tapaban los botones de
  abajo: Producir, Forzar inicio, la mano de defensa).

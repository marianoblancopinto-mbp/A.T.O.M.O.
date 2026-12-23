# Notas — motor

## Estado actual
- T17 (ataques en paralelo por correspondencia) en PR: sin otro trabajo en curso.

## A tener en cuenta
- Los plazos de Correspondencia se aplican "perezosos" (`engine/deadlines.ts`): sólo cuando
  alguien consulta o juega. Si nadie abre la partida, no avanza.
- Desde PR #3 quedó sin probar en una partida real: misiones, carrera nuclear, espionaje y tratados.
- Los avisos que sólo valen durante una batalla llevan `whileBattle: true`; `clearBattleNotices`
  (`engine/committed.ts`) los borra al cerrarla; con `battleId` borra sólo los de esa batalla.
- Correspondencia: las ofensivas comprometidas contra un jugador viven en `pendingDefenses`, no en
  `battleState`. `onPendingBattle` las pone un momento en `battleState` para reusar
  `commitBattle` y los suministros. Partidas viejas pueden no tener el campo: usar `?? []`.

## Bitácora
- 2026-12-15 — claude/project-thread-y11gnv — se crea el rol.
- 2026-12-15 — claude/project-thread-fifihu — T4: "OFENSIVA EN CURSO" se borra al terminar la batalla (PR #9).
- 2026-12-15 — claude/modest-thompson-7xuqgk — T3: test de partida completa hasta la victoria en los dos modos; sin arreglos al motor.
- 2026-12-16 — claude/project-thread-fifihu — T17: varias ofensivas por turno en Correspondencia.
- 2026-12-16 — claude/project-thread-fifihu — T20: `engine/bot.ts` (`botCandidates`, `runBots`, `personalityFor`, `estimateAttackWin`). Decide con `projectFor`; `runBots` también mueve la IA neutral en vivo. En simulaciones de 3 IAs las partidas terminan con victoria nuclear en 6 a 15 años.
- 2026-12-17 — claude/project-thread-fifihu — T22a: `generateNuclearDesign` avisa sólo al dueño (`targetPlayerId`); la carrera nuclear es secreta.
- 2026-12-17 — claude/project-thread-fifihu — T22c: avisos CONQUEST/NEUTRALIZED llevan `attackerId` y `defenderId`.

## T25 — La producción espera las defensas de la ronda (2026-12-20)
- Falla que vio Mariano: el último en jugar terminaba su turno con ataques sin defender y la
  producción se abría igual, antes de saber qué países se conquistaban.
- Ahora `roundPhase` tiene un tercer valor, `RESOLUTION`: jugaron todos y quedan ofensivas en
  `pendingDefenses`. No hay plazo general (cada ofensiva tiene el suyo). `finishRoundIfResolved`
  (turn.ts) cierra la ronda (victoria nuclear, año nuevo, producción) cuando se resuelve la última,
  y se llama tras cada comando (`executeCommand`) y tras cada defensa automática (`applyDeadlines`).
- La victoria nuclear se decide al cerrar de verdad la ronda: si una batalla le saca el silo, el
  despliegue se aborta antes (ahora `applyDeadlines` también corre `reconcile`).
- Expulsar al jugador de turno cuando era el último de la ronda ahora cierra la ronda (antes le
  daba otro turno al primero, sin cambiar de año).
- Pendiente de decidir con Mariano: un jugador que se queda sin países no queda eliminado (nada
  marca `isEliminated` salvo la expulsión), así que sigue recibiendo turnos.

## T26 — Eliminación al perder el último país (2026-12-21, Mariano: "Sí, eliminarlo")
- `eliminateDefeated` (turn.ts): quien no tiene países queda `isEliminated`, aviso público
  "COMANDANTE ELIMINADO", se anulan sus ofensivas pendientes, sus tratados pendientes pasan a
  CANCELLED y los activos a EXPIRED, y nadie lo espera (producción ni turno; si era su turno, pasa).
- Si queda un solo comandante (por eliminación o expulsión) gana: `winner` + `victoryType:
  'last_standing'`. La victoria nuclear ahora marca `victoryType: 'nuclear'`.
- `settleRound` = eliminaciones + cierre de ronda hasta que no cambie nada. Corre tras cada comando,
  tras cada plazo vencido y tras la jugada de la IA neutral en vivo (session.ts).

## Revisión 21/12 — terreno de los 15 países que faltaban (2026-12-21)
- `biomeData.ts`: Alaska, California, México, Texas, Quebec, Cuba, Venezuela, Kamchatka, Tailandia,
  Etiopía, Marruecos, Costa de Marfil, Sudáfrica, Mozambique y Madagascar tenían "Desconocido" y
  ninguna bonificación. Terrenos elegidos por geografía (propuesta del equipo, Mariano puede
  cambiarlos). Un test exige terreno para los 60 países.
- 2026-12-23 — claude/modest-thompson-7xuqgk — T3 al día con main: la batalla de Correspondencia del test pasa a ofensiva pendiente (T17).

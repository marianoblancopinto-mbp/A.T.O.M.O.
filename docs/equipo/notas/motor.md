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
- 2026-12-16 — claude/project-thread-fifihu — T17: varias ofensivas por turno en Correspondencia.
- 2026-12-16 — claude/project-thread-fifihu — T20: `engine/bot.ts` (`botCandidates`, `runBots`, `personalityFor`, `estimateAttackWin`). Decide con `projectFor`; `runBots` también mueve la IA neutral en vivo. En simulaciones de 3 IAs las partidas terminan con victoria nuclear en 6 a 15 años.
- 2026-12-17 — claude/project-thread-fifihu — T22a: `generateNuclearDesign` avisa sólo al dueño (`targetPlayerId`); la carrera nuclear es secreta.
- 2026-12-17 — claude/project-thread-fifihu — T22c: avisos CONQUEST/NEUTRALIZED llevan `attackerId` y `defenderId`.

# Notas — motor

## Estado actual
- T4 (parte del motor) en PR #9: sin trabajo en curso.

## A tener en cuenta
- Los plazos de Correspondencia se aplican "perezosos" (`engine/deadlines.ts`): sólo cuando
  alguien consulta o juega. Si nadie abre la partida, no avanza.
- Desde PR #3 quedó sin probar en una partida real: misiones, carrera nuclear, espionaje y tratados.
- Los avisos que sólo valen durante una batalla llevan `whileBattle: true`; `clearBattleNotices`
  (`engine/committed.ts`) los borra al cerrarla.

## Bitácora
- 2026-12-15 — claude/project-thread-y11gnv — se crea el rol.
- 2026-12-15 — claude/project-thread-fifihu — T4: "OFENSIVA EN CURSO" se borra al terminar la batalla (PR #9).

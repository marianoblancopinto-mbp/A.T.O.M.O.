# Notas — motor

## Estado actual
- T3 hecha (`shared/src/engine/partida.test.ts`): una partida entera por comandos llega a la victoria
  en vivo y en correspondencia. Sin trabajo en curso.

## A tener en cuenta
- Los plazos de Correspondencia se aplican "perezosos" (`engine/deadlines.ts`): sólo cuando
  alguien consulta o juega. Si nadie abre la partida, no avanza.
- `partida.test.ts` cubre misiones (planta desalinizadora), carrera nuclear, espionaje y tratados;
  el mapa se arma a mano (A casi todo, B 4 países) para no jugar cientos de turnos.
- Un tratado aceptado entra en vigor el año siguiente al de la aceptación: si se acepta después
  de que cerró la ronda, se corre un año.
- Dudas de reglas abiertas (para Mariano, vía producto): el aviso "DISEÑO COMPLETADO" es público y
  dice el país, aunque el manual trata los diseños como algo a descubrir (RulesModal.tsx:512-513);
  el manual dice que la red de espionaje se arma en cualquier país propio, una vez por país y hasta 4
  (RulesModal.tsx:530-532), y el motor sólo acepta las 4 sedes fijas y no lleva la cuenta.
- Los avisos que sólo valen durante una batalla llevan `whileBattle: true`; `clearBattleNotices`
  (`engine/committed.ts`) los borra al cerrarla.

## Bitácora
- 2026-12-15 — claude/project-thread-y11gnv — se crea el rol.
- 2026-12-15 — claude/project-thread-fifihu — T4: "OFENSIVA EN CURSO" se borra al terminar la batalla (PR #9).
- 2026-12-15 — claude/modest-thompson-7xuqgk — T3: test de partida completa hasta la victoria en los dos modos; sin arreglos al motor.

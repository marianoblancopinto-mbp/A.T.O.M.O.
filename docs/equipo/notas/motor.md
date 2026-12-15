# Notas — motor

## Estado actual
- Sin tareas en curso.

## A tener en cuenta
- Los avisos que sólo valen durante una batalla llevan `whileBattle: true` y el motor los borra al
  cerrarla (`clearBattleNotices` en `engine/committed.ts`, T01).
- `REVEAL_ATTACKER_CARD_TO_DEFENDER` (en `engine/view.ts`) contradice el manual a propósito: la
  IA neutral está calibrada así. No cambiar sin decisión de Mariano.

## Bitácora
- 2026-12-15 — claude/project-thread-fifihu — T01: "OFENSIVA EN CURSO" se borra al terminar la batalla.

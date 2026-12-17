import { describe, it, expect } from 'vitest';
import { clashWhy } from './clashWhy';

const card = (regiment: 'A' | 'B' | 'C', tier: 1 | 2 | 3 | 4) => ({ id: 'card-1', regiment, tier, variant: 0 });

describe('por qué salió cada puntaje', () => {
    it('muestra bonus del ataque y terreno de la defensa', () => {
        const w = clashWhy({ attackerCard: card('B', 3), defenderCard: card('B', 2), attackerScore: 4, defenderScore: 3, winner: 'attacker' });
        expect(w.attack).toBe('Infantería 3 +1 bonus = 4');
        expect(w.defense).toBe('Infantería 2 +1 terreno = 3');
    });
    it('una carta de otro regimiento no suma', () => {
        const w = clashWhy({ attackerCard: card('A', 2), defenderCard: card('C', 4), attackerScore: 2, defenderScore: 1, winner: 'attacker' });
        expect(w.attack).toBe('Aéreo 2 = 2');
        expect(w.defense).toBe('Artillería 0 (no es Aéreo) +1 terreno = 1');
    });
});

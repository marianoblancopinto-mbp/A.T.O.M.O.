import type { BattleReport } from '@atomo/shared';

type Clash = BattleReport['clashes'][number];
const REG: Record<string, string> = { A: 'Aéreo', B: 'Infantería', C: 'Artillería' };
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/**
 * Por qué salió cada puntaje de una ronda, en una línea por lado. Se arma con
 * lo que ya trae el informe: lo que no es la carta son bonus (del ataque) o
 * terreno y defensas del país (de la defensa).
 */
export function clashWhy(c: Clash): { attack: string; defense: string } {
    const att = c.attackerCard;
    const attBonus = c.attackerScore - att.tier;
    const attack = `${REG[att.regiment]} ${att.tier}${attBonus ? ` ${signed(attBonus)} bonus` : ''} = ${c.attackerScore}`;

    const def = c.defenderCard;
    const matches = !!def && def.regiment === att.regiment;
    const base = matches ? def!.tier : 0;
    const terrain = c.defenderScore - base;
    const card = !def ? 'Sin carta' : matches ? `${REG[def.regiment]} ${def.tier}` : `${REG[def.regiment]} 0 (no es ${REG[att.regiment]})`;
    const defense = `${card}${terrain ? ` ${signed(terrain)} terreno` : ''} = ${c.defenderScore}`;
    return { attack, defense };
}

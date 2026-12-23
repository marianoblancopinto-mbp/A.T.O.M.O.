/**
 * Jugadores de IA (bots) por reglas, para cualquier asiento.
 *
 * El bot decide con la VISTA de su jugador (projectFor): ve lo mismo que vería
 * una persona sentada ahí (su mano, su inventario, el mapa) y nada de lo ajeno.
 * No hace trampa y no usa servicios pagos: son reglas y un poco de azar.
 *
 * Dos piezas, separadas a propósito para poder enchufarlas en otros lados:
 *
 *  - botCandidates(view, botId, random): lista de comandos que el bot quiere
 *    jugar ahora, en orden de preferencia. Es puro: no toca el estado.
 *  - runBots(state, botIds, ctx): el "conductor". Mientras algún bot tenga algo
 *    que hacer, prueba sus candidatos con executeCommand (la misma autoridad que
 *    usan las personas) y aplica el primero válido. Para cuando todos esperan a
 *    un humano o se llega al tope de pasos.
 *
 * Qué hace un bot, por prioridad:
 *  1. Defender las ofensivas que recibe (gasta suministros si le sirven).
 *  2. Jugar su parte de una batalla en curso (en vivo o comprometida).
 *  3. Responder ofertas de tratado (las evalúa cláusula por cláusula).
 *  4. Avanzar en la carrera nuclear (diseño, mineral, silo, combustible, despliegue).
 *  5. En el preturno: producir suministros y marcarse listo.
 *  6. En su turno: proponer pactos a un vecino amenazante, atacar donde tiene
 *     buenas chances (estimadas simulando la batalla) y terminar el turno.
 *
 * Cada bot tiene una "personalidad" fija derivada de su id (más o menos
 * agresivo, más o menos prudente), para que no jueguen todos igual.
 */

import type { GameState } from '../game/state';
import type { BattleState, Card, Regiment } from '../gameTypes';
import type { PlayerData } from '../playerTypes';
import type { TerritoryCard, TechnologyType, SupplyItem } from '../productionTypes';
import { TECHNOLOGY_REQUIREMENTS } from '../productionTypes';
import type { Treaty, TreatyClause } from '../treatyTypes';
import { REGIONS } from '../data/mapRegions';
import { REGION_ADJACENCY } from '../data/mapData';
import type { Command } from './commands';
import { executeCommand } from './commands';
import { projectFor } from './view';
import { validAttackSources, computeBonuses, buildDeck, needsAiMove, aiMove, HAND_SIZE, NEUTRAL_AI_ID } from './combat';
import { autoDefense, COMMIT_SIZE } from './committed';
import { calculateAttackerScore, selectBestDefenderCard } from './ai';
import { DESIGN_NAME } from './actions';
import { sameId, getPlayer, currentPlayer, ownedRegions, availableCards, hasRoute, owns, type EngineContext } from './helpers';
import type { Random } from './rng';

// ============================================================================
// Personalidad
// ============================================================================

export interface BotPersonality {
    /** 0..1: cuántos ataques lanza por turno y cuánto riesgo acepta. */
    aggression: number;
    /** 0..1: cuánto cede en tratados ante un vecino más fuerte. */
    caution: number;
}

function hashString(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

export function personalityFor(botId: string | number): BotPersonality {
    const h = hashString(String(botId));
    return { aggression: 0.35 + ((h & 0xff) / 255) * 0.6, caution: ((h >>> 8) & 0xff) / 255 };
}

// ============================================================================
// Combate
// ============================================================================

type AttackerBonuses = BattleState['attackerBonuses'];
type DefenderBonuses = BattleState['defenderBonuses'];

const terrainFor = (d: DefenderBonuses, r: Regiment) => (r === 'A' ? d.air : r === 'B' ? d.inf : d.art);

/** Qué tan fuerte es una carta atacando ese país (su puntaje menos el terreno a favor del defensor). */
const attackEdge = (c: Card, a: AttackerBonuses, d: DefenderBonuses) => calculateAttackerScore(c, a) - terrainFor(d, c.regiment);

/** Las 3 cartas de ataque: las de más ventaja sobre el terreno. */
export function chooseAttackCards(hand: Card[], a: AttackerBonuses, d: DefenderBonuses): Card[] {
    return [...hand].sort((x, y) => attackEdge(y, a, d) - attackEdge(x, a, d) || y.tier - x.tier).slice(0, COMMIT_SIZE);
}

/**
 * Probabilidad estimada de ganar un ataque, simulando manos al azar: el bot
 * elige sus 3 cartas y el defensor responde con la defensa automática.
 */
export function estimateAttackWin(view: GameState, attacker: PlayerData, sourceId: string, targetId: string, random: Random, samples = 16): number {
    const { attackerBonuses, defenderBonuses } = computeBonuses(view, attacker, sourceId, targetId);
    let wins = 0;
    for (let i = 0; i < samples; i++) {
        const deck = buildDeck(random);
        const attack = chooseAttackCards(deck.slice(0, HAND_SIZE), attackerBonuses, defenderBonuses);
        const fake = {
            attackerBonuses, defenderBonuses,
            defenderHand: deck.slice(HAND_SIZE, HAND_SIZE * 2),
            incomingRegiments: attack.map(c => c.regiment),
        } as unknown as BattleState;
        const defense = autoDefense(fake);
        let won = 0;
        attack.forEach((att, k) => {
            const def = defense[k];
            const defScore = (def && def.regiment === att.regiment ? def.tier : 0) + terrainFor(defenderBonuses, att.regiment);
            if (calculateAttackerScore(att, attackerBonuses) > defScore) won++;
        });
        if (won >= 2) wins++;
    }
    return wins / samples;
}

/** Suministros que pueden llegar a `front`: hasta `sets` juegos completos (4 cartas cada uno) y hasta `singles` sueltos. */
function suppliesFor(view: GameState, me: PlayerData, front: string, sets: number, singles: number): string[] {
    const ok = (s: SupplyItem) => hasRoute(view, me.id, s.originCountry, front);
    const food = me.supplies.food.filter(ok), man = me.supplies.manufacture.filter(ok), en = me.supplies.energy.filter(ok);
    const n = Math.min(sets, food.length, man.length, en.length);
    const ids = [...food.slice(0, n), ...man.slice(0, n), ...en.slice(0, n)].map(s => s.id);
    const rest = [...food.slice(n), ...man.slice(n), ...en.slice(n)].slice(0, singles).map(s => s.id);
    return [...ids, ...rest];
}

function battleCommands(view: GameState, me: PlayerData): Command[] {
    const out: Command[] = [];

    // Ofensivas que esperan mi defensa (correspondencia).
    for (const b of view.pendingDefenses ?? []) {
        if (!sameId(b.defender.id, me.id) || b.phase !== 'DEFENDER_COMMIT') continue;
        if (b.defenderHand.length === HAND_SIZE) {
            const ids = suppliesFor(view, me, b.targetRegionId, 2, 2);
            if (ids.length) out.push({ type: 'BATTLE_USE_SUPPLIES', supplyIds: ids, battleId: b.id });
        }
        out.push({ type: 'BATTLE_COMMIT', cardIds: autoDefense(b).map(c => c.id), battleId: b.id });
    }

    const b = view.battleState;
    if (!b) return out;
    const isAttacker = sameId(b.attacker.id, me.id);
    const isDefender = sameId(b.defender.id, me.id);
    if (!isAttacker && !isDefender) return out;

    switch (b.phase) {
        case 'ATTACKER_COMMIT':
            if (!isAttacker) break;
            if (b.attackerHand.length === HAND_SIZE) {
                // Contra otro jugador, todo lo que llegue; contra fuerzas locales, sólo un juego completo.
                const ids = b.defender.id === NEUTRAL_AI_ID ? suppliesFor(view, me, b.attackSourceId, 1, 0) : suppliesFor(view, me, b.attackSourceId, 2, 1);
                if (ids.length) out.push({ type: 'BATTLE_USE_SUPPLIES', supplyIds: ids });
            }
            out.push({ type: 'BATTLE_COMMIT', cardIds: chooseAttackCards(b.attackerHand, b.attackerBonuses, b.defenderBonuses).map(c => c.id) });
            break;
        case 'DEFENDER_COMMIT':
            if (isDefender) out.push({ type: 'BATTLE_COMMIT', cardIds: autoDefense(b).map(c => c.id) });
            break;
        case 'ATTACKER_SELECTION': {
            if (!isAttacker || !b.attackerHand.length) break;
            const best = [...b.attackerHand].sort((x, y) => attackEdge(y, b.attackerBonuses, b.defenderBonuses) - attackEdge(x, b.attackerBonuses, b.defenderBonuses))[0];
            out.push({ type: 'BATTLE_PLAY_CARD', cardId: best.id });
            break;
        }
        case 'DEFENDER_SELECTION':
            if (isDefender && b.currentAttackerCard && b.defenderHand.length) {
                const card = selectBestDefenderCard(b.currentAttackerCard, b.attackerBonuses, b.defenderHand, b.defenderBonuses);
                out.push({ type: 'BATTLE_PLAY_CARD', cardId: card.id });
            }
            break;
        // Pasar de ronda y cerrar le tocan al atacante: si el bot defiende, la persona mira el resultado a su ritmo.
        case 'RESOLUTION':
            if (isAttacker) out.push({ type: 'BATTLE_NEXT_ROUND' });
            break;
        case 'VICTORY':
        case 'DEFEAT':
            if (isAttacker) out.push({ type: 'BATTLE_CLOSE' });
            break;
    }
    return out;
}

// ============================================================================
// Tratados
// ============================================================================

/** Cuánto le conviene el tratado al bot (positivo: le conviene). */
export function treatyValue(t: Pick<Treaty, 'clauses'>, meId: unknown): number {
    let v = 0;
    for (const c of t.clauses as TreatyClause[]) {
        const give = sameId(c.sourcePlayerId, meId) ? -1 : sameId(c.targetPlayerId, meId) ? 1 : 0;
        const forever = c.duration === -1 ? 1.6 : 1;
        if (c.type === 'REGION_CESSION') v += give * 6;
        else if (c.type === 'NON_AGGRESSION') v += (give > 0 ? 0.6 : -0.4) * (c.data.regionIds?.length ?? 1) * forever;
        else v += give * 1.5 * forever;
    }
    return v;
}

const regionCount = (view: GameState, id: unknown) => ownedRegions(view, id).length;

function treatyResponses(view: GameState, me: PlayerData, p: BotPersonality): Command[] {
    const out: Command[] = [];
    for (const t of view.treaties) {
        if (t.status !== 'PENDING_APPROVAL' || !sameId(t.targetPlayerId, me.id)) continue;
        const stronger = regionCount(view, t.creatorId) > regionCount(view, me.id) * 1.3;
        const threshold = stronger ? -1.5 * p.caution : 0;
        out.push({ type: 'RESPOND_TREATY', treatyId: t.id, accept: treatyValue(t, me.id) >= threshold });
    }
    return out;
}

/** Mis países que limitan con los de `otherId`, y los de él que limitan con los míos. */
function borderWith(view: GameState, meId: unknown, otherId: unknown): { mine: string[]; theirs: string[] } {
    const mine = new Set<string>(), theirs = new Set<string>();
    for (const r of ownedRegions(view, meId)) {
        for (const n of REGION_ADJACENCY[r] ?? []) {
            if (owns(view, otherId, n)) { mine.add(r); theirs.add(n); }
        }
    }
    return { mine: [...mine], theirs: [...theirs] };
}

/**
 * Pacto de no agresión mutuo con el vecino más fuerte, si es una amenaza. Como
 * mucho una oferta por pareja cada dos años, y nunca dos ofertas propias abiertas.
 */
function treatyProposal(view: GameState, me: PlayerData): Command | null {
    if (view.treaties.some(t => t.status === 'PENDING_APPROVAL' && sameId(t.creatorId, me.id))) return null;
    const year = view.gameDate.getUTCFullYear();
    const mine = regionCount(view, me.id);
    const rivals = view.players
        .filter(o => !sameId(o.id, me.id) && !o.isEliminated)
        .map(o => ({ o, n: regionCount(view, o.id), border: borderWith(view, me.id, o.id) }))
        .filter(x => x.border.mine.length && x.n > mine * 1.2)
        .filter(x => !view.treaties.some(t =>
            ((sameId(t.creatorId, me.id) && sameId(t.targetPlayerId, x.o.id)) || (sameId(t.creatorId, x.o.id) && sameId(t.targetPlayerId, me.id)))
            && (['ACTIVE', 'PENDING_START', 'PENDING_APPROVAL'].includes(t.status) || t.createdAtYear >= year - 1)))
        .sort((a, b) => b.n - a.n);
    const target = rivals[0];
    if (!target) return null;
    return {
        type: 'PROPOSE_TREATY',
        targetPlayerId: target.o.id,
        clauses: [
            { type: 'NON_AGGRESSION', duration: 2, sourcePlayerId: me.id, targetPlayerId: target.o.id, data: { regionIds: target.border.mine } },
            { type: 'NON_AGGRESSION', duration: 2, sourcePlayerId: target.o.id, targetPlayerId: me.id, data: { regionIds: target.border.theirs } },
        ],
    };
}

// ============================================================================
// Producción y carrera nuclear
// ============================================================================

const free = (cards: TerritoryCard[], used: Set<string>) => cards.filter(c => !c.usedThisTurn && !used.has(c.id));

function pickCard(view: GameState, me: PlayerData, cards: TerritoryCard[], type: string, used: Set<string>, routeTo?: string): TerritoryCard | undefined {
    const c = free(cards, used).find(x => x.type === type && (!routeTo || hasRoute(view, me.id, x.country, routeTo)));
    if (c) used.add(c.id);
    return c;
}

const hasDesign = (me: PlayerData) => me.specialCards.some(c => c.name === DESIGN_NAME);
const hasMineral = (me: PlayerData) => me.specialCards.some(c => c.type === 'SECRET_MINERAL');

/** Pasos de la carrera nuclear que el bot puede dar ya, del más cercano a la victoria al más lejano. */
function nuclearCommands(view: GameState, me: PlayerData): Command[] {
    const out: Command[] = [];
    const { technologies: techs, rawMaterials: raws } = availableCards(view, me.id);
    const mineRegions = ownedRegions(view, me.id);

    // Despliegue.
    if (!me.nuclearDeploymentActive && hasDesign(me) && hasMineral(me)) {
        for (const silo of me.silos) {
            if (me.siloStatus[silo]?.status === 'active' && me.siloFuelCards?.[silo] && owns(view, me.id, silo)) {
                out.push({ type: 'INITIATE_DEPLOYMENT', siloId: silo });
            }
        }
    }
    // Combustible para los silos terminados.
    for (const silo of me.silos) {
        if (me.siloStatus[silo]?.status === 'construction') continue;
        const assigned = me.siloFuelCards?.[silo];
        if (assigned && raws.some(c => c.id === assigned)) continue;
        const fuel = pickCard(view, me, raws, 'COMBUSTIBLE_NUCLEAR', new Set(), silo);
        if (fuel) out.push({ type: 'ASSIGN_SILO_FUEL', siloId: silo, fuelCardId: fuel.id });
    }
    // Mineral secreto.
    const loc = me.secretMineralLocation;
    if (loc && !hasMineral(me) && owns(view, me.id, loc)) {
        const used = new Set<string>();
        const tech = pickCard(view, me, techs, 'INDUSTRIA_PESADA', used);
        const iron = pickCard(view, me, raws, 'HIERRO', used, loc);
        const water = pickCard(view, me, raws, 'AGUA_DULCE', used, loc);
        if (tech && iron && water) out.push({ type: 'EXTRACT_MINERAL', regionId: loc, techId: tech.id, ironId: iron.id, waterId: water.id });
    }
    // Diseño.
    if (!hasDesign(me)) {
        for (const region of mineRegions.filter(r => view.regionResources?.nuclearWarCapable.includes(r))) {
            const used = new Set<string>();
            const tech = pickCard(view, me, techs, 'INDUSTRIA_ELECTRONICA', used);
            const raw = pickCard(view, me, raws, 'CONDUCTORES_SEMICONDUCTORES', used, region);
            if (tech && raw) { out.push({ type: 'GENERATE_NUCLEAR_DESIGN', regionId: region, techId: tech.id, rawId: raw.id }); break; }
        }
    }
    // Silo: en el país propio con menos vecinos ajenos.
    if (me.silos.length === 0) {
        const exposure = (r: string) => (REGION_ADJACENCY[r] ?? []).filter(n => !owns(view, me.id, n)).length;
        for (const region of [...mineRegions].sort((a, b) => exposure(a) - exposure(b)).slice(0, 4)) {
            const used = new Set<string>();
            const l = pickCard(view, me, techs, 'INDUSTRIA_LIGERA', used);
            const h = pickCard(view, me, techs, 'INDUSTRIA_PESADA', used);
            const e = pickCard(view, me, techs, 'INDUSTRIA_ELECTRONICA', used);
            const iron = pickCard(view, me, raws, 'HIERRO', used, region);
            const alum = pickCard(view, me, raws, 'ALUMINIO', used, region);
            const semi = pickCard(view, me, raws, 'CONDUCTORES_SEMICONDUCTORES', used, region);
            if (l && h && e && iron && alum && semi) {
                out.push({ type: 'CONSTRUCT_SILO', regionId: region, techLightId: l.id, techHeavyId: h.id, techElecId: e.id, ironId: iron.id, alumId: alum.id, semiId: semi.id });
                break;
            }
        }
    }
    return out;
}

/** Cartas que conviene no gastar en producción porque las pide un paso nuclear que todavía falta. */
function nuclearReserve(view: GameState, me: PlayerData): Map<string, number> {
    const need = new Map<string, number>();
    const want = (types: string[]) => {
        const count = new Map<string, number>();
        types.forEach(t => count.set(t, (count.get(t) ?? 0) + 1));
        count.forEach((n, t) => need.set(t, Math.max(need.get(t) ?? 0, n)));
    };
    const regions = ownedRegions(view, me.id);
    if (!hasDesign(me) && regions.some(r => view.regionResources?.nuclearWarCapable.includes(r))) want(['INDUSTRIA_ELECTRONICA', 'CONDUCTORES_SEMICONDUCTORES']);
    if (me.secretMineralLocation && !hasMineral(me) && owns(view, me.id, me.secretMineralLocation)) want(['INDUSTRIA_PESADA', 'HIERRO', 'AGUA_DULCE']);
    if (me.silos.length === 0) want(['INDUSTRIA_LIGERA', 'INDUSTRIA_PESADA', 'INDUSTRIA_ELECTRONICA', 'HIERRO', 'ALUMINIO', 'CONDUCTORES_SEMICONDUCTORES']);
    if (me.silos.some(s => me.siloStatus[s]?.status !== 'construction' && !me.siloFuelCards?.[s])) want(['COMBUSTIBLE_NUCLEAR']);
    return need;
}

function productionCommands(view: GameState, me: PlayerData): Command[] {
    const out: Command[] = [];
    const { technologies, rawMaterials } = availableCards(view, me.id);
    const reserve = nuclearReserve(view, me);
    const left = new Map<string, number>();
    [...technologies, ...rawMaterials].filter(c => !c.usedThisTurn).forEach(c => left.set(c.type, (left.get(c.type) ?? 0) + 1));
    const spendable = (type: string) => (left.get(type) ?? 0) > (reserve.get(type) ?? 0);
    const used = new Set<string>();
    for (const tech of free(technologies, used)) {
        if (!spendable(tech.type)) continue;
        const need = TECHNOLOGY_REQUIREMENTS[tech.type as TechnologyType];
        if (!spendable(need)) continue;
        const raw = free(rawMaterials, used).find(r => r.type === need);
        if (!raw) continue;
        used.add(tech.id); used.add(raw.id);
        left.set(tech.type, left.get(tech.type)! - 1);
        left.set(need, left.get(need)! - 1);
        out.push({ type: 'PRODUCE_SUPPLY', techId: tech.id, rawId: raw.id });
    }
    return out;
}

// ============================================================================
// Ataques
// ============================================================================

/** Valor de conquistar un país para este bot. */
function regionValue(view: GameState, me: PlayerData, regionId: string): number {
    let v = 1;
    const deck = view.productionDeck;
    if (deck) v += 0.25 * (deck.technologies.filter(c => c.country === regionId).length + deck.rawMaterials.filter(c => c.country === regionId).length);
    if (regionId === me.secretMineralLocation && !hasMineral(me)) v += 3;
    if (!hasDesign(me) && view.regionResources?.nuclearWarCapable.includes(regionId)) v += 1.5;
    // Cartas que le faltan para un paso nuclear y que da ese país.
    if (deck) {
        const reserve = nuclearReserve(view, me);
        const mine = availableCards(view, me.id);
        const have = (t: string) => [...mine.technologies, ...mine.rawMaterials].some(c => c.type === t);
        const gives = new Set([...deck.technologies, ...deck.rawMaterials].filter(c => c.country === regionId).map(c => c.type));
        reserve.forEach((_, t) => { if (!have(t) && gives.has(t as never)) v += 1; });
    }
    const owner = view.owners[regionId];
    if (owner != null) {
        // Frenar al que va primero, y a quien ya anunció un despliegue nuclear.
        const leader = view.players.filter(p => !p.isEliminated).sort((a, b) => regionCount(view, b.id) - regionCount(view, a.id))[0];
        if (leader && sameId(leader.id, owner) && !sameId(owner, me.id)) v += 0.5;
        if (getPlayer(view, owner)?.nuclearDeploymentActive) v += 2;
    }
    return v;
}

function attackCommands(view: GameState, me: PlayerData, p: BotPersonality, random: Random): Command[] {
    const maxAttacks = 1 + Math.round(p.aggression * 3);
    if (view.usedAttackSources.length >= maxAttacks) return [];
    const minWin = 0.55 - 0.25 * p.aggression;
    const options: { cmd: Command; score: number }[] = [];
    for (const { id: target } of REGIONS) {
        if (owns(view, me.id, target)) continue;
        const sources = validAttackSources(view, me.id, target);
        if (!sources.length) continue;
        let best = { src: '', win: -1 };
        for (const src of sources.slice(0, 3)) {
            const win = estimateAttackWin(view, me, src, target, random);
            if (win > best.win) best = { src, win };
        }
        if (best.win < minWin) continue;
        options.push({ cmd: { type: 'ATTACK', sourceId: best.src, targetId: target }, score: best.win * regionValue(view, me, target) });
    }
    return options.sort((a, b) => b.score - a.score).slice(0, 3).map(o => o.cmd);
}

// ============================================================================
// Decisión
// ============================================================================

/**
 * Lo que el bot quiere jugar ahora, en orden de preferencia (vacío: nada que
 * hacer hasta que cambie algo). `view` es la vista proyectada de su jugador.
 */
export function botCandidates(view: GameState, botId: string | number, random: Random): Command[] {
    const me = getPlayer(view, botId);
    if (!me || me.isEliminated || view.winner || view.gameOver || !view.gameStarted) return [];
    const p = personalityFor(botId);
    const out: Command[] = [...battleCommands(view, me), ...treatyResponses(view, me, p)];

    // Con una batalla propia abierta no se puede hacer otra cosa.
    const b = view.battleState;
    if (b && (sameId(b.attacker.id, me.id) || sameId(b.defender.id, me.id))) return out;

    out.push(...nuclearCommands(view, me));

    if (view.roundPhase === 'PRODUCTION') {
        if (!view.productionReadyIds.map(String).includes(String(me.id))) {
            out.push(...productionCommands(view, me), { type: 'SET_PRODUCTION_READY', ready: true });
        }
        return out;
    }

    if (view.roundPhase === 'ACTION' && sameId(currentPlayer(view)?.id, me.id) && !b) {
        const proposal = treatyProposal(view, me);
        if (proposal) out.push(proposal);
        out.push(...attackCommands(view, me, p, random), { type: 'END_TURN' });
    }
    return out;
}

// ============================================================================
// Conductor
// ============================================================================

export interface RunBotsResult {
    state: GameState;
    /** Comandos aplicados (0: ningún bot tenía nada que hacer). */
    steps: number;
}

/**
 * Hace jugar a los bots hasta que todos esperan a otro jugador (o hasta
 * `maxSteps`). Cada comando pasa por executeCommand, igual que los de las
 * personas. Si no queda ningún jugador humano activo, no juega: la partida
 * espera, en vez de correr sola.
 */
export function runBots(state: GameState, botIds: readonly (string | number)[], ctx: EngineContext, maxSteps = 250): RunBotsResult {
    const bots = botIds.map(String);
    let s = state;
    let steps = 0;
    while (steps < maxSteps) {
        if (!s.gameStarted || s.winner || s.gameOver) break;
        if (!s.players.some(p => !p.isEliminated && !bots.includes(String(p.id)))) break;
        // En vivo, la IA neutral elige su carta en el servidor (igual que en la sala).
        if (needsAiMove(s)) { s = aiMove(s); steps++; continue; }
        let acted = false;
        for (const id of bots) {
            const me = getPlayer(s, id);
            if (!me || me.isEliminated) continue;
            for (const cmd of botCandidates(projectFor(s, id), id, ctx.random)) {
                const r = executeCommand(s, id, cmd, ctx);
                if (r.ok) { s = r.state; acted = true; steps++; break; }
            }
            if (acted) break;
        }
        if (!acted) break;
    }
    return { state: s, steps };
}

/**
 * Una partida completa, de la producción a la victoria, jugada por comandos.
 *
 * El mapa se arma a mano (A tiene casi todo, B un puñado de países) para no
 * jugar cientos de turnos; cada paso clave pasa por `executeCommand`, como lo
 * mandaría el servidor. Después de cada comando se revisa que la vista de cada
 * jugador no muestre lo privado del otro. Semilla fija: sirve de referencia.
 */

import { describe, it, expect } from 'vitest';
import {
    createGame, DEFAULT_SETTINGS, executeCommand, projectFor, seededRandom, validAttackSources, availableCards, hasRoute,
    ESPIONAGE_HQS, DESIGN_NAME, applyDeadlines, type GameState, type GameSettings,
} from '../index';

const MIN = 60_000;
const T0 = Date.UTC(2026, 0, 1);
const SEED = 7;
const seats = [{ playerId: 'A', name: 'Ana' }, { playerId: 'B', name: 'Beto' }];
const DESAL_BASES = ['espana', 'marruecos', 'arabia', 'chile', 'california'];
/** Tipos de carta que A va a necesitar: sus países no se le dan a B. */
const NEEDED = ['INDUSTRIA_ELECTRONICA', 'CONDUCTORES_SEMICONDUCTORES', 'INDUSTRIA_PESADA', 'HIERRO', 'AGUA_DULCE',
    'INDUSTRIA_LIGERA', 'ALUMINIO', 'COMBUSTIBLE_NUCLEAR', 'CENTRALES_TERMICAS', 'HIDROCARBUROS'];

const cur = (s: GameState) => String(s.players[s.currentPlayerIndex].id);
const player = (s: GameState, id: string) => s.players.find(p => p.id === id)!;
const year = (s: GameState) => s.gameDate.getFullYear();

/** Lo que de un jugador no debe aparecer nunca en la vista del otro. */
function secretTokens(s: GameState, id: string): string[] {
    const p = player(s, id);
    return [
        ...p.specialCards.map(c => c.id),
        ...(p.intelReports ?? []).map(r => r.id),
        ...p.supplies.food.map(x => x.id), ...p.supplies.manufacture.map(x => x.id), ...p.supplies.energy.map(x => x.id),
        ...p.inventory.rawMaterials.map(c => c.id), ...p.inventory.technologies.map(c => c.id),
    ];
}

function checkViews(s: GameState) {
    for (const [me, rival] of [['A', 'B'], ['B', 'A']]) {
        const v = projectFor(s, me);
        const r = v.players.find(p => p.id === rival)!;
        expect(r.secretMineralLocation).toBeNull();
        expect(r.specialCards).toEqual([]);
        expect(r.silos).toEqual([]);
        expect(r.siloStatus).toEqual({});
        expect(r.siloFuelCards).toEqual({});
        expect(r.intelReports).toEqual([]);
        expect(r.activeSpecialMissions).toEqual([]);
        expect(r.inventory).toEqual({ rawMaterials: [], technologies: [] });
        expect(r.supplies).toEqual({ food: [], manufacture: [], energy: [] });
        // Lo público sí viaja.
        expect(r.nuclearDeploymentActive).toBe(player(s, rival).nuclearDeploymentActive);
        expect(v.notifications.every(n => n.targetPlayerId == null || String(n.targetPlayerId) === me)).toBe(true);
        expect(v.treaties.every(t => String(t.creatorId) === me || String(t.targetPlayerId) === me)).toBe(true);
        const json = JSON.stringify(v);
        for (const token of secretTokens(s, rival)) expect(json).not.toContain(token);
        const b = v.battleState;
        if (b) {
            expect(b.deck).toEqual([]);
            expect('isAiCheating' in b).toBe(false);
            if (String(b.attacker.id) === me) expect(b.defenderHand).toEqual([]);
            else expect(b.attackerCommit ?? null).toBeNull();
            if (String(b.defender.id) === me) expect(b.attackerHand).toEqual([]);
        }
    }
}

/** Mesa de juego con reloj: cada comando avanza un minuto y se revisan las vistas. */
function table(pace: GameSettings['pace']) {
    const settings: GameSettings = { ...DEFAULT_SETTINGS, pace, turnMinutes: 60 };
    let now = T0;
    let seed = 100;
    let s = createGame(seats, 'A', settings, seededRandom(SEED), T0);

    const t = {
        get s() { return s; },
        set s(v: GameState) { s = v; },
        get now() { return now; },
        wait(minutes: number) { now += minutes * MIN; },
        run(actor: string, cmd: unknown): GameState {
            now += MIN;
            const r = executeCommand(s, actor, cmd, { random: seededRandom(seed++), now });
            if (!r.ok) throw new Error(`${actor} ${(cmd as { type: string }).type}: ${r.reason}`);
            s = r.state;
            checkViews(s);
            return s;
        },
        /** Lo que hace el servidor al consultar la partida: aplicar los plazos vencidos. */
        expire() {
            s = applyDeadlines(s, now, seededRandom(seed++));
            checkViews(s);
        },
        rejects(actor: string, cmd: unknown): string {
            const r = executeCommand(s, actor, cmd, { random: seededRandom(1), now });
            if (r.ok) throw new Error('se esperaba un rechazo');
            return r.reason;
        },
        /** Una carta disponible y sin usar de A, con ruta hasta `to` si hace falta. */
        card(category: 'technology' | 'rawMaterial', type: string, to?: string): string {
            const avail = availableCards(s, 'A');
            const pool = category === 'technology' ? avail.technologies : avail.rawMaterials;
            const c = pool.find(x => x.type === type && !x.usedThisTurn && (!to || hasRoute(s, 'A', x.country, to)));
            if (!c) throw new Error(`A no tiene ${type}`);
            return c.id;
        },
        /** Juega (terminando turnos y marcando LISTO) hasta que le toque actuar a A. */
        untilATurn() {
            for (let i = 0; i < 10; i++) {
                if (s.roundPhase === 'PRODUCTION') {
                    t.run('A', { type: 'SET_PRODUCTION_READY', ready: true });
                    t.run('B', { type: 'SET_PRODUCTION_READY', ready: true });
                } else if (cur(s) !== 'A') t.run('B', { type: 'END_TURN' });
                else return;
            }
            throw new Error('A nunca recibió el turno');
        },
    };
    return t;
}

/** A se queda con casi todo el mapa; B con 4 países que A no necesita para su carrera nuclear. */
function arrangeMap(s: GameState): { state: GameState; bRegions: string[] } {
    const a = player(s, 'A');
    const reserved = new Set<string>([
        a.secretMineralLocation!, ...ESPIONAGE_HQS, ...DESAL_BASES, ...s.regionResources!.nuclearWarCapable,
        ...[...s.productionDeck!.technologies, ...s.productionDeck!.rawMaterials].filter(c => NEEDED.includes(c.type)).map(c => c.country),
    ]);
    const bRegions = Object.keys(s.owners).sort().filter(r => !reserved.has(r)).slice(0, 4);
    const owners = Object.fromEntries(Object.keys(s.owners).map(r => [r, bRegions.includes(r) ? 'B' : 'A']));
    return { state: { ...s, owners }, bRegions };
}

function attackOnB(s: GameState, bRegions: string[]) {
    for (const targetId of bRegions) {
        const src = validAttackSources(s, 'A', targetId);
        if (src.length) return { sourceId: src[0], targetId };
    }
    throw new Error('A no puede atacar a B');
}

function playGame(pace: GameSettings['pace']) {
    const t = table(pace);
    const async = pace === 'async';
    const arranged = arrangeMap(t.s);
    t.s = arranged.state;
    const { bRegions } = arranged;
    expect(bRegions).toHaveLength(4);
    checkViews(t.s);

    // --- Año 2100: preturno de producción ---
    expect(t.s.roundPhase).toBe('PRODUCTION');
    t.run('A', { type: 'PRODUCE_SUPPLY', techId: t.card('technology', 'CENTRALES_TERMICAS'), rawId: t.card('rawMaterial', 'HIDROCARBUROS') });
    const energy = player(t.s, 'A').supplies.energy;
    expect(energy).toHaveLength(1);
    t.untilATurn();
    expect(year(t.s)).toBe(2100);

    // Misión: planta desalinizadora pagada con la energía producida.
    const desal = DESAL_BASES.find(r => t.s.owners[r] === 'A' && hasRoute(t.s, 'A', energy[0].originCountry, r))!;
    t.run('A', { type: 'ACTIVATE_MISSION', missionId: 'planta_desalinizacion', baseRegionId: desal, supplyIds: [energy[0].id] });
    expect(player(t.s, 'A').specialCards.some(c => c.type === 'PLANTA_DESALINIZADORA')).toBe(true);
    expect(player(t.s, 'A').inventory.rawMaterials.some(c => c.type === 'AGUA_DULCE' && c.country === desal)).toBe(true);

    // Red de espionaje y un espionaje sobre B.
    const hq = ESPIONAGE_HQS.find(r => t.s.owners[r] === 'A')!;
    t.run('A', { type: 'CREATE_ESPIONAGE_NETWORK', hqId: hq, techId: t.card('technology', 'INDUSTRIA_ELECTRONICA'), semiId: t.card('rawMaterial', 'CONDUCTORES_SEMICONDUCTORES', hq) });
    const spy = player(t.s, 'A').specialCards.find(c => c.type === 'ESPIONAJE')!;
    t.run('A', { type: 'EXECUTE_ESPIONAGE', cardId: spy.id, targetPlayerId: 'B', infoType: 'mineral' });
    const intel = player(t.s, 'A').intelReports!.at(-1)!;
    expect(intel.targetPlayerId).toBe('B');
    expect(player(t.s, 'A').specialCards.some(c => c.id === spy.id)).toBe(false);

    // Ataque y batalla.
    const atk = attackOnB(t.s, bRegions);
    t.run('A', { type: 'ATTACK', ...atk });
    expect(t.rejects('A', { type: 'END_TURN' })).toMatch(/batalla/);
    let attackerWon: boolean;
    if (async) {
        expect(t.s.battleState!.phase).toBe('ATTACKER_COMMIT');
        t.run('A', { type: 'BATTLE_COMMIT', cardIds: t.s.battleState!.attackerHand.slice(0, 3).map(c => c.id) });
        // La ofensiva queda pendiente con su propio plazo y A sigue jugando su turno (T17).
        expect(t.s.battleState).toBeNull();
        expect(t.s.pendingDefenses).toHaveLength(1);
        const pending = t.s.pendingDefenses![0];
        expect(pending.phase).toBe('DEFENDER_COMMIT');
        expect(pending.defenseDeadlineAt).toBeGreaterThan(t.now);
        expect(t.s.deadline!.kind).toBe('turn');
        t.run('B', { type: 'BATTLE_COMMIT', battleId: pending.id, cardIds: pending.defenderHand.slice(0, 3).map(c => c.id) });
        expect(t.s.pendingDefenses).toHaveLength(0);
        const report = t.s.battleReports.at(-1)!;
        expect(report.clashes).toHaveLength(3);
        attackerWon = report.winner === 'attacker';
        expect(t.s.deadline!.kind).toBe('turn');
    } else {
        expect(t.s.battleState!.phase).toBe('ATTACKER_SELECTION');
        for (let i = 0; i < 3 && !['VICTORY', 'DEFEAT'].includes(t.s.battleState!.phase); i++) {
            t.run('A', { type: 'BATTLE_PLAY_CARD', cardId: t.s.battleState!.attackerHand[0].id });
            t.run('B', { type: 'BATTLE_PLAY_CARD', cardId: t.s.battleState!.defenderHand[0].id });
            t.run('A', { type: 'BATTLE_NEXT_ROUND' });
        }
        attackerWon = t.s.battleState!.phase === 'VICTORY';
        expect(['VICTORY', 'DEFEAT']).toContain(t.s.battleState!.phase);
        t.run('B', { type: 'BATTLE_CLOSE' });
        expect(t.s.battleState).toBeNull();
    }
    expect(t.s.owners[atk.targetId]).toBe(attackerWon ? 'A' : 'B');

    // Tratado: B le cede a A un país (no el atacado); A lo acepta.
    const ceded = bRegions.find(r => r !== atk.targetId)!;
    t.run('B', { type: 'PROPOSE_TREATY', targetPlayerId: 'A', clauses: [{ type: 'REGION_CESSION', sourcePlayerId: 'B', targetPlayerId: 'A', data: { regionId: ceded } }] });
    const treatyId = t.s.treaties.at(-1)!.id;
    expect(projectFor(t.s, 'A').treaties.map(x => x.id)).toContain(treatyId);
    t.run('A', { type: 'RESPOND_TREATY', treatyId, accept: true });
    // Las cláusulas entran en vigor el año próximo.
    expect(t.s.treaties.find(x => x.id === treatyId)!.status).toBe('PENDING_START');
    t.run('A', { type: 'END_TURN' });

    if (async) {
        // Nadie juega durante más de un plazo: vence (el turno de B o el preturno) y el motor sigue
        // solo. El servidor aplica los plazos al consultar la partida, igual que acá.
        const before = { phase: t.s.roundPhase, cur: cur(t.s), turn: t.s.turnOrderIndex, year: year(t.s) };
        const expired = t.s.deadline!;
        t.wait(61);
        expect(t.now).toBeGreaterThan(expired.at);
        t.expire();
        const after = { phase: t.s.roundPhase, cur: cur(t.s), turn: t.s.turnOrderIndex, year: year(t.s) };
        expect(after).not.toEqual(before);
        if (expired.kind === 'turn') expect(t.s.notifications.at(-1)!.title).toBe('TURNO VENCIDO');
        expect(t.s.deadline!.at).toBeGreaterThan(t.now);
    }

    // --- Año 2101: el tratado entra en vigor; diseño, mineral y silo ---
    t.untilATurn();
    expect(year(t.s)).toBe(2101);
    expect(t.s.treaties.find(x => x.id === treatyId)!.status).toBe('ACTIVE');
    expect(t.s.owners[ceded]).toBe('A');

    const nuclear = t.s.regionResources!.nuclearWarCapable.find(r => t.s.owners[r] === 'A')!;
    t.run('A', { type: 'GENERATE_NUCLEAR_DESIGN', regionId: nuclear, techId: t.card('technology', 'INDUSTRIA_ELECTRONICA'), rawId: t.card('rawMaterial', 'CONDUCTORES_SEMICONDUCTORES', nuclear) });
    expect(player(t.s, 'A').specialCards.some(c => c.name === DESIGN_NAME)).toBe(true);

    const mine = player(t.s, 'A').secretMineralLocation!;
    expect(t.s.owners[mine]).toBe('A');
    t.run('A', { type: 'EXTRACT_MINERAL', regionId: mine, techId: t.card('technology', 'INDUSTRIA_PESADA'),
        ironId: t.card('rawMaterial', 'HIERRO', mine), waterId: t.card('rawMaterial', 'AGUA_DULCE', mine) });
    expect(player(t.s, 'A').specialCards.some(c => c.type === 'SECRET_MINERAL')).toBe(true);

    const silo = nuclear;
    t.run('A', { type: 'CONSTRUCT_SILO', regionId: silo,
        techLightId: t.card('technology', 'INDUSTRIA_LIGERA'), techHeavyId: t.card('technology', 'INDUSTRIA_PESADA'), techElecId: t.card('technology', 'INDUSTRIA_ELECTRONICA'),
        ironId: t.card('rawMaterial', 'HIERRO', silo), alumId: t.card('rawMaterial', 'ALUMINIO', silo), semiId: t.card('rawMaterial', 'CONDUCTORES_SEMICONDUCTORES', silo) });
    expect(player(t.s, 'A').siloStatus[silo].status).toBe('construction');
    const fuel = t.card('rawMaterial', 'COMBUSTIBLE_NUCLEAR', silo);
    expect(t.rejects('A', { type: 'ASSIGN_SILO_FUEL', siloId: silo, fuelCardId: fuel })).toMatch(/construcción/);
    t.run('A', { type: 'END_TURN' });

    // --- El silo tarda dos turnos de A en quedar operativo ---
    t.untilATurn();
    expect(year(t.s)).toBe(2102);
    expect(player(t.s, 'A').siloStatus[silo].status).toBe('construction');
    t.run('A', { type: 'END_TURN' });
    t.untilATurn();
    expect(year(t.s)).toBe(2103);
    expect(player(t.s, 'A').siloStatus[silo].status).toBe('active');

    // Combustible y despliegue.
    t.run('A', { type: 'ASSIGN_SILO_FUEL', siloId: silo, fuelCardId: fuel });
    t.run('A', { type: 'INITIATE_DEPLOYMENT', siloId: silo });
    expect(player(t.s, 'A').nuclearDeploymentActive).toBe(true);
    expect(projectFor(t.s, 'B').players.find(p => p.id === 'A')!.nuclearDeploymentActive).toBe(true);

    // Al cerrar la ronda con un único despliegue, A gana.
    t.run('A', { type: 'END_TURN' });
    if (!t.s.winner) t.run('B', { type: 'END_TURN' });
    expect(t.s.winner?.id).toBe('A');
    expect(t.s.notifications.at(-1)!.title).toBe('¡DOMINIO TOTAL!');
    if (async) expect(t.s.deadline).toBeNull();

    // Desenlace: sólo el ganador lo elige, una vez; la partida no acepta más jugadas.
    expect(t.rejects('B', { type: 'SET_ENDGAME_CHOICE', choice: 'destruction' })).toMatch(/ganador/);
    t.run('A', { type: 'SET_ENDGAME_CHOICE', choice: 'victory' });
    expect(t.s.endgameChoice).toBe('victory');
    expect(t.rejects('A', { type: 'SET_ENDGAME_CHOICE', choice: 'destruction' })).toMatch(/ya fue elegido/);
    expect(t.rejects('B', { type: 'END_TURN' })).toMatch(/terminó/);
    return t.s;
}

describe('partida completa hasta la victoria', () => {
    it('en vivo', () => {
        const s = playGame('live');
        expect(s.settings.pace).toBe('live');
        expect(s.deadline).toBeNull();
    });
    it('por correspondencia (combate comprometido y un plazo vencido)', () => {
        const s = playGame('async');
        expect(s.settings.pace).toBe('async');
    });
    it('con la misma semilla se juega igual (resultado de referencia)', () => {
        const a = playGame('live'), b = playGame('live');
        expect(a.owners).toEqual(b.owners);
        expect(a.battleReports).toEqual(b.battleReports);
        expect(a.gameDate).toEqual(b.gameDate);
    });
});

import { describe, it, expect } from 'vitest';
import {
    createGame, DEFAULT_SETTINGS, executeCommand, projectFor, seededRandom, validAttackSources, applyDeadlines, availableCards, settleRound,
    type GameState,
} from '../index';

const MIN = 60_000;
const T0 = Date.UTC(2026, 0, 1);
const settings = { ...DEFAULT_SETTINGS, pace: 'async' as const, turnMinutes: 60 };
const seats = [{ playerId: 'A', name: 'Ana' }, { playerId: 'B', name: 'Beto' }];
const newGame = (seed = 7) => createGame(seats, 'A', settings, seededRandom(seed), T0);

function run(s: GameState, actor: string, cmd: unknown, now = T0, seed = 3): GameState {
    const r = executeCommand(s, actor, cmd, { random: seededRandom(seed), now });
    if (!r.ok) throw new Error(r.reason);
    return r.state;
}
function rejects(s: GameState, actor: string, cmd: unknown, now = T0): string {
    const r = executeCommand(s, actor, cmd, { random: seededRandom(1), now });
    if (r.ok) throw new Error('se esperaba un rechazo');
    return r.reason;
}
const cur = (s: GameState) => String(s.players[s.currentPlayerIndex].id);
const other = (s: GameState) => (cur(s) === 'A' ? 'B' : 'A');
const toAction = (s: GameState) => run(run(s, 'A', { type: 'SET_PRODUCTION_READY', ready: true }), 'B', { type: 'SET_PRODUCTION_READY', ready: true });
function anAttack(s: GameState, neutral = false) {
    const me = cur(s);
    for (const t of Object.keys(s.owners)) {
        if (String(s.owners[t]) === me) continue;
        const src = validAttackSources(neutral ? { ...s, owners: { ...s.owners, [t]: null } } : s, me, t);
        if (src.length) return { sourceId: src[0], targetId: t };
    }
    throw new Error('sin ataques');
}

describe('correspondencia: plazos', () => {
    it('la partida arranca con plazo de preturno', () => {
        const s = newGame();
        expect(s.deadline).toEqual({ kind: 'production', at: T0 + 60 * MIN });
    });
    it('al cerrarse el preturno arranca el plazo del turno', () => {
        const s = toAction(newGame());
        expect(s.deadline?.kind).toBe('turn');
    });
    it('si vence el preturno, la ronda empieza sola', () => {
        const s = applyDeadlines(newGame(), T0 + 61 * MIN, seededRandom(1));
        expect(s.roundPhase).toBe('ACTION');
        expect(s.deadline).toEqual({ kind: 'turn', at: T0 + 120 * MIN });
    });
    it('si vence el turno, pasa al siguiente jugador', () => {
        const s = toAction(newGame());
        const before = cur(s);
        const after = applyDeadlines(s, T0 + 61 * MIN, seededRandom(1));
        expect(cur(after)).not.toBe(before);
        expect(after.notifications.at(-1)?.title).toBe('TURNO VENCIDO');
    });
    it('aplica en orden varios plazos vencidos mientras nadie miraba', () => {
        const s = toAction(newGame());
        const later = applyDeadlines(s, T0 + 10 * 60 * MIN, seededRandom(1));
        expect(later.gameDate.getUTCFullYear()).toBeGreaterThan(2100);
        expect(later.deadline!.at).toBeGreaterThan(T0 + 10 * 60 * MIN);
    });
});

function allAttacks(s: GameState) {
    const me = cur(s), out: { sourceId: string; targetId: string }[] = [];
    for (const t of Object.keys(s.owners)) {
        if (String(s.owners[t]) !== other(s)) continue;
        for (const src of validAttackSources(s, me, t)) out.push({ sourceId: src, targetId: t });
    }
    return out;
}
// Lanza y compromete una ofensiva; devuelve el estado nuevo.
function launch(s: GameState, atk: { sourceId: string; targetId: string }, now = T0) {
    const attacker = cur(s);
    s = run(s, attacker, { type: 'ATTACK', ...atk }, now);
    return run(s, attacker, { type: 'BATTLE_COMMIT', cardIds: s.battleState!.attackerHand.slice(0, 3).map(c => c.id) }, now);
}
// Busca dos ataques sobre frentes distintos (ningún país repetido).
function twoAttacks(s: GameState) {
    const all = allAttacks(s);
    for (const a of all) for (const b of all) {
        const ids = new Set([a.sourceId, a.targetId, b.sourceId, b.targetId]);
        if (ids.size === 4) return [a, b];
    }
    throw new Error('sin dos frentes');
}

describe('correspondencia: combate comprometido', () => {
    it('el atacante compromete 3 cartas, sigue jugando y el defensor ve sólo los regimientos', () => {
        let s = toAction(newGame());
        const attacker = cur(s), defender = other(s);
        s = run(s, attacker, { type: 'ATTACK', ...anAttack(s) });
        expect(s.battleState!.phase).toBe('ATTACKER_COMMIT');
        expect(rejects(s, attacker, { type: 'BATTLE_COMMIT', cardIds: [s.battleState!.attackerHand[0].id] })).toMatch(/exactamente 3/);
        const ids = s.battleState!.attackerHand.slice(0, 3).map(c => c.id);
        s = run(s, attacker, { type: 'BATTLE_COMMIT', cardIds: ids }, T0 + 10 * MIN);
        // La batalla queda esperando al defensor y el turno del atacante sigue con su reloj.
        expect(s.battleState).toBeNull();
        expect(s.pendingDefenses).toHaveLength(1);
        expect(s.pendingDefenses[0].phase).toBe('DEFENDER_COMMIT');
        expect(s.pendingDefenses[0].defenseDeadlineAt).toBe(T0 + 70 * MIN);
        expect(s.deadline).toEqual({ kind: 'turn', at: T0 + 60 * MIN });
        expect(cur(s)).toBe(attacker);

        const vDef = projectFor(s, defender).pendingDefenses[0];
        expect(vDef.attackerCommit).toBeNull();
        expect(vDef.incomingRegiments).toHaveLength(3);
        expect(vDef.attackerHand).toEqual([]);
        expect(projectFor(s, attacker).pendingDefenses[0].attackerCommit).toHaveLength(3);
    });

    it('al defender se resuelven las 3 rondas y queda un informe', () => {
        let s = toAction(newGame());
        const attacker = cur(s), defender = other(s);
        const atk = anAttack(s);
        s = run(s, attacker, { type: 'ATTACK', ...atk });
        s = run(s, attacker, { type: 'BATTLE_COMMIT', cardIds: s.battleState!.attackerHand.slice(0, 3).map(c => c.id) }, T0 + 10 * MIN);
        const b = s.pendingDefenses[0];
        s = run(s, defender, { type: 'BATTLE_COMMIT', battleId: b.id, cardIds: b.defenderHand.slice(0, 3).map(c => c.id) }, T0 + 40 * MIN);
        expect(s.pendingDefenses).toHaveLength(0);
        const r = s.battleReports.at(-1)!;
        expect(r.clashes).toHaveLength(3);
        expect(String(s.owners[atk.targetId])).toBe(r.winner === 'attacker' ? attacker : defender);
        expect(s.deadline).toEqual({ kind: 'turn', at: T0 + 60 * MIN });
    });

    it('si el defensor no responde, defiende el sistema', () => {
        let s = toAction(newGame());
        const attacker = cur(s);
        s = run(s, attacker, { type: 'ATTACK', ...anAttack(s) });
        s = run(s, attacker, { type: 'BATTLE_COMMIT', cardIds: s.battleState!.attackerHand.slice(0, 3).map(c => c.id) });
        s = applyDeadlines(s, T0 + 61 * MIN, seededRandom(2));
        expect(s.pendingDefenses).toHaveLength(0);
        expect(s.battleReports.at(-1)!.autoDefense).toBe(true);
    });

    it('el aviso "OFENSIVA EN CURSO" desaparece cuando la batalla termina', () => {
        const enCurso = (st: GameState, who: string) => projectFor(st, who).notifications.some(n => n.title === 'OFENSIVA EN CURSO');
        // Defensa a mano.
        let s = toAction(newGame());
        const attacker = cur(s), defender = other(s);
        s = run(s, attacker, { type: 'ATTACK', ...anAttack(s) });
        s = run(s, attacker, { type: 'BATTLE_COMMIT', cardIds: s.battleState!.attackerHand.slice(0, 3).map(c => c.id) });
        expect(enCurso(s, defender)).toBe(true);
        expect(enCurso(s, attacker)).toBe(false);
        const b = s.pendingDefenses[0];
        const resolved = run(s, defender, { type: 'BATTLE_COMMIT', battleId: b.id, cardIds: b.defenderHand.slice(0, 3).map(c => c.id) });
        expect(enCurso(resolved, defender)).toBe(false);
        // Defensa automática por plazo vencido.
        const auto = applyDeadlines(s, T0 + 61 * MIN, seededRandom(2));
        expect(auto.pendingDefenses).toHaveLength(0);
        expect(enCurso(auto, defender)).toBe(false);
        expect(projectFor(auto, defender).notifications.some(n => n.title === 'DEFENSA AUTOMÁTICA')).toBe(true);
    });

    it('contra un país neutral la batalla se resuelve al comprometer', () => {
        let s = toAction(newGame());
        const attacker = cur(s);
        const atk = anAttack(s, true);
        s = { ...s, owners: { ...s.owners, [atk.targetId]: null } };
        s = run(s, attacker, { type: 'ATTACK', ...atk });
        s = run(s, attacker, { type: 'BATTLE_COMMIT', cardIds: s.battleState!.attackerHand.slice(0, 3).map(c => c.id) });
        expect(s.battleState).toBeNull();
        expect(s.battleReports).toHaveLength(1);
    });

    it('el modo en vivo no tiene plazos y sigue usando el combate interactivo', () => {
        let s = createGame(seats, 'A', { ...DEFAULT_SETTINGS }, seededRandom(7), T0);
        expect(s.deadline).toBeNull();
        s = toAction(s);
        s = run(s, cur(s), { type: 'ATTACK', ...anAttack(s) });
        expect(s.battleState!.phase).toBe('ATTACKER_SELECTION');
    });
});

describe('correspondencia: ataques en paralelo', () => {
    // Una partida con mucho territorio enemigo en la frontera para tener varios frentes.
    function setup() {
        for (let seed = 1; seed < 60; seed++) {
            const s = toAction(newGame(seed));
            try { twoAttacks(s); return s; } catch { /* probar otra semilla */ }
        }
        throw new Error('ninguna semilla con dos frentes');
    }

    it('lanza dos ofensivas en un mismo turno sin esperar al defensor', () => {
        let s = setup();
        const attacker = cur(s), defender = other(s);
        const [a, b] = twoAttacks(s);
        s = launch(s, a, T0 + 5 * MIN);
        s = launch(s, b, T0 + 15 * MIN);
        expect(s.pendingDefenses).toHaveLength(2);
        expect(new Set(s.pendingDefenses.map(p => p.id)).size).toBe(2);
        expect(s.pendingDefenses.map(p => p.defenseDeadlineAt)).toEqual([T0 + 65 * MIN, T0 + 75 * MIN]);
        expect(cur(s)).toBe(attacker);
        // El defensor ve las dos.
        expect(projectFor(s, defender).pendingDefenses).toHaveLength(2);
    });

    it('un frente con una ofensiva pendiente no se puede volver a atacar', () => {
        let s = setup();
        const attacker = cur(s);
        const [a] = twoAttacks(s);
        s = launch(s, a);
        expect(validAttackSources(s, attacker, a.targetId)).toEqual([]);
        expect(rejects(s, attacker, { type: 'ATTACK', ...a })).toMatch(/ofensiva/i);
    });

    it('el defensor responde cada una cuando puede, en cualquier orden', () => {
        let s = setup();
        const defender = other(s);
        const [a, b] = twoAttacks(s);
        s = launch(s, a);
        s = launch(s, b);
        s = run(s, cur(s), { type: 'END_TURN' }, T0 + 20 * MIN);
        expect(cur(s)).toBe(defender);
        expect(s.pendingDefenses).toHaveLength(2);
        const [p1, p2] = s.pendingDefenses;
        s = run(s, defender, { type: 'BATTLE_COMMIT', battleId: p2.id, cardIds: p2.defenderHand.slice(0, 3).map(c => c.id) }, T0 + 25 * MIN);
        expect(s.pendingDefenses.map(p => p.id)).toEqual([p1.id]);
        s = run(s, defender, { type: 'BATTLE_COMMIT', battleId: p1.id, cardIds: p1.defenderHand.slice(0, 3).map(c => c.id) }, T0 + 30 * MIN);
        expect(s.pendingDefenses).toHaveLength(0);
        expect(s.battleReports).toHaveLength(2);
    });

    it('cada ofensiva sin respuesta se defiende sola cuando vence su propio plazo', () => {
        let s = setup();
        const [a, b] = twoAttacks(s);
        s = launch(s, a, T0 + 5 * MIN);
        s = launch(s, b, T0 + 30 * MIN);
        s = applyDeadlines(s, T0 + 70 * MIN, seededRandom(2));
        expect(s.pendingDefenses).toHaveLength(1);
        expect(s.battleReports.filter(r => r.autoDefense)).toHaveLength(1);
        s = applyDeadlines(s, T0 + 95 * MIN, seededRandom(2));
        expect(s.pendingDefenses).toHaveLength(0);
        expect(s.battleReports.filter(r => r.autoDefense)).toHaveLength(2);
    });

    it('si el anfitrión expulsa a un jugador, las ofensivas pendientes en que participa se anulan', () => {
        let s = setup();
        const [a, b] = twoAttacks(s);
        s = launch(s, a);
        s = launch(s, b);
        // B es atacante o defensor de las dos (A es el anfitrión).
        s = run(s, 'A', { type: 'KICK_PLAYER', playerId: 'B' });
        expect(s.pendingDefenses).toHaveLength(0);
        expect(s.notifications.some(n => n.title === 'OFENSIVA EN CURSO')).toBe(false);
    });

    it('nadie más ve las ofensivas pendientes ajenas', () => {
        const three = [...seats, { playerId: 'C', name: 'Ceci' }];
        let s = createGame(three, 'A', settings, seededRandom(7), T0);
        for (const p of ['A', 'B', 'C']) s = run(s, p, { type: 'SET_PRODUCTION_READY', ready: true });
        const me = cur(s);
        const target = Object.keys(s.owners).find(t => String(s.owners[t]) !== me && s.owners[t] !== null && validAttackSources(s, me, t).length);
        if (!target) return;
        const def = String(s.owners[target]);
        const outsider = ['A', 'B', 'C'].find(p => p !== me && p !== def)!;
        s = launch(s, { sourceId: validAttackSources(s, me, target)[0], targetId: target });
        expect(projectFor(s, def).pendingDefenses).toHaveLength(1);
        expect(projectFor(s, outsider).pendingDefenses).toHaveLength(0);
    });
});

describe('correspondencia: fin de ronda con ofensivas pendientes', () => {
    // El primero pasa sin atacar; el último ataca al primero y compromete.
    function lastAttacks(seed = 7, strongest = false) {
        let s = toAction(newGame(seed));
        const first = cur(s);
        s = run(s, first, { type: 'END_TURN' }, T0 + 5 * MIN);
        const last = cur(s);
        const atk = allAttacks(s)[0];
        if (!strongest) return { s: launch(s, atk, T0 + 10 * MIN), first, last, atk };
        s = run(s, last, { type: 'ATTACK', ...atk }, T0 + 10 * MIN, seed);
        const best = [...s.battleState!.attackerHand].sort((a, b) => b.tier - a.tier).slice(0, 3).map(c => c.id);
        return { s: run(s, last, { type: 'BATTLE_COMMIT', cardIds: best }, T0 + 10 * MIN), first, last, atk };
    }

    it('si el último termina su turno con ataques sin defender, no se abre la producción', () => {
        let { s, first, last } = lastAttacks();
        s = run(s, last, { type: 'END_TURN' }, T0 + 20 * MIN);
        expect(s.roundPhase).toBe('RESOLUTION');
        expect(s.gameDate.getUTCFullYear()).toBe(2100);
        expect(s.deadline).toBeNull();
        expect(rejects(s, last, { type: 'END_TURN' })).toMatch(/ronda terminó/);
        expect(rejects(s, last, { type: 'SET_PRODUCTION_READY', ready: true })).toMatch(/producción/);
        expect(rejects(s, last, { type: 'ATTACK', ...allAttacks({ ...s, roundPhase: 'ACTION' })[0] })).toMatch(/ronda terminó/);
        expect(projectFor(s, first).pendingDefenses).toHaveLength(1);
    });

    it('al resolverse la última defensa se abre la producción con los países ya conquistados', () => {
        let { s, first, last, atk } = lastAttacks();
        s = run(s, last, { type: 'END_TURN' }, T0 + 20 * MIN);
        const b = s.pendingDefenses[0];
        s = run(s, first, { type: 'BATTLE_COMMIT', battleId: b.id, cardIds: b.defenderHand.slice(0, 3).map(c => c.id) }, T0 + 30 * MIN);
        expect(s.pendingDefenses).toHaveLength(0);
        expect(s.roundPhase).toBe('PRODUCTION');
        expect(s.gameDate.getUTCFullYear()).toBe(2101);
        expect(s.deadline).toEqual({ kind: 'production', at: T0 + 90 * MIN });
        const winner = s.battleReports.at(-1)!.winner === 'attacker' ? last : first;
        expect(String(s.owners[atk.targetId])).toBe(winner);
        // Las cartas del país disputado están a disposición de quien lo tiene ahora.
        const deckCards = [...s.productionDeck!.technologies, ...s.productionDeck!.rawMaterials].filter(c => c.country === atk.targetId).map(c => c.id);
        const mine = (who: string) => { const a = availableCards(s, who); return [...a.technologies, ...a.rawMaterials].map(c => c.id); };
        for (const id of deckCards) {
            expect(mine(winner)).toContain(id);
            expect(mine(winner === first ? last : first)).not.toContain(id);
        }
    });

    it('si la última defensa se hace sola por plazo, la producción arranca desde ese momento', () => {
        let { s, last } = lastAttacks();
        s = run(s, last, { type: 'END_TURN' }, T0 + 20 * MIN);
        s = applyDeadlines(s, T0 + 75 * MIN, seededRandom(2));
        expect(s.battleReports.at(-1)!.autoDefense).toBe(true);
        expect(s.roundPhase).toBe('PRODUCTION');
        expect(s.gameDate.getUTCFullYear()).toBe(2101);
        // La defensa vencía a los 70 minutos: el preturno cuenta desde ahí.
        expect(s.deadline).toEqual({ kind: 'production', at: T0 + 130 * MIN });
    });

    it('la victoria nuclear se decide después de las batallas de la ronda', () => {
        const seen = new Set<boolean>();
        for (let seed = 1; seed <= 60 && seen.size < 2; seed++) {
            let { s, first, last, atk } = lastAttacks(seed, true);
            // El defensor tiene su despliegue nuclear activo desde el país atacado.
            s = { ...s, players: s.players.map(p => String(p.id) === first ? { ...p, silos: [atk.targetId], nuclearDeploymentActive: true } : p) };
            s = run(s, last, { type: 'END_TURN' }, T0 + 20 * MIN);
            expect(s.winner).toBeNull();
            s = applyDeadlines(s, T0 + 75 * MIN, seededRandom(2));
            const lost = s.battleReports.at(-1)!.winner === 'attacker';
            seen.add(lost);
            // Si perdió el silo en la batalla, el despliegue se aborta y no gana.
            expect(s.winner?.id ?? null).toBe(lost ? null : first);
        }
        expect(seen.size).toBe(2);
    });

    it('si al último se le vence el turno con ataques pendientes, también se espera la defensa', () => {
        let { s } = lastAttacks();
        s = applyDeadlines(s, T0 + 66 * MIN, seededRandom(2));
        expect(s.roundPhase).toBe('RESOLUTION');
        expect(s.pendingDefenses).toHaveLength(1);
    });

    it('sin ataques pendientes, el último que termina abre la producción como siempre', () => {
        let s = toAction(newGame());
        s = run(s, cur(s), { type: 'END_TURN' });
        s = run(s, cur(s), { type: 'END_TURN' });
        expect(s.roundPhase).toBe('PRODUCTION');
        expect(s.gameDate.getUTCFullYear()).toBe(2101);
    });

    it('si el anfitrión expulsa al último de la ronda en su turno, la ronda se cierra', () => {
        const three = [...seats, { playerId: 'C', name: 'Ceci' }];
        for (let seed = 1; seed < 40; seed++) {
            let s = createGame(three, 'A', settings, seededRandom(seed), T0);
            for (const p of ['A', 'B', 'C']) s = run(s, p, { type: 'SET_PRODUCTION_READY', ready: true });
            const last = String(s.players[s.turnOrder.at(-1)!].id);
            if (last === 'A') continue;
            s = run(s, cur(s), { type: 'END_TURN' });
            s = run(s, cur(s), { type: 'END_TURN' });
            expect(cur(s)).toBe(last);
            s = run(s, 'A', { type: 'KICK_PLAYER', playerId: last });
            expect(s.roundPhase).toBe('PRODUCTION');
            expect(s.gameDate.getUTCFullYear()).toBe(2101);
            return;
        }
        throw new Error('ninguna semilla sirvió');
    });
});

describe('eliminación al perder el último país', () => {
    const three = [...seats, { playerId: 'C', name: 'Ceci' }];
    const game3 = (seed = 7, s2 = settings) => createGame(three, 'A', s2, seededRandom(seed), T0);
    // Le saca a `who` todos sus países (pasan a `to`).
    const strip = (s: GameState, who: string, to: string): GameState =>
        ({ ...s, owners: Object.fromEntries(Object.entries(s.owners).map(([r, o]) => [r, String(o) === who ? to : o])) });
    const elim = (s: GameState, who: string) => s.players.find(p => String(p.id) === who)!.isEliminated;

    it('queda fuera, todos lo ven y la producción no lo espera', () => {
        let s = strip(game3(), 'C', 'A');
        s = run(s, 'A', { type: 'SET_PRODUCTION_READY', ready: true });
        expect(elim(s, 'C')).toBe(true);
        expect(s.winner).toBeNull();
        for (const who of ['A', 'B', 'C']) expect(projectFor(s, who).notifications.some(n => n.title === 'COMANDANTE ELIMINADO' && /Ceci/.test(n.message))).toBe(true);
        expect(rejects(s, 'C', { type: 'SET_PRODUCTION_READY', ready: true })).toMatch(/inválido/);
        s = run(s, 'B', { type: 'SET_PRODUCTION_READY', ready: true });
        expect(s.roundPhase).toBe('ACTION');
    });

    it('si era su turno, el turno pasa al siguiente y no vuelve a tocarle', () => {
        let s = game3();
        for (const p of ['A', 'B', 'C']) s = run(s, p, { type: 'SET_PRODUCTION_READY', ready: true });
        const victim = cur(s);
        const heir = ['A', 'B', 'C'].find(p => p !== victim)!;
        s = settleRound(strip(s, victim, heir), seededRandom(3));
        expect(elim(s, victim)).toBe(true);
        expect(cur(s)).not.toBe(victim);
        // Termina la ronda sin que le vuelva a tocar, y la siguiente tampoco lo incluye.
        const seen = new Set<string>();
        for (let i = 0; i < 4 && s.roundPhase === 'ACTION'; i++) { seen.add(cur(s)); s = run(s, cur(s), { type: 'END_TURN' }); }
        expect(seen.has(victim)).toBe(false);
        expect(s.roundPhase).toBe('PRODUCTION');
        expect(s.turnOrder.map(i => String(s.players[i].id))).not.toContain(victim);
    });

    it('sus ofensivas pendientes se anulan y sus tratados terminan', () => {
        let s = game3();
        const t = (id: string, status: string, a: string, b: string) => ({ id, creatorId: a, targetPlayerId: b, status, clauses: [], createdAtMonth: 0, createdAtYear: 2100, history: [] });
        const fake = { ...s.battleState, id: 'p1', attacker: { id: 'C', name: 'Ceci', color: '#fff' }, defender: { id: 'B', name: 'Beto', color: '#fff' }, phase: 'DEFENDER_COMMIT' } as any;
        s = { ...strip(s, 'C', 'A'), pendingDefenses: [fake], treaties: [t('t1', 'ACTIVE', 'A', 'C'), t('t2', 'PENDING_START', 'C', 'B'), t('t3', 'ACTIVE', 'A', 'B')] as any };
        s = run(s, 'A', { type: 'SET_PRODUCTION_READY', ready: true });
        expect(s.pendingDefenses).toHaveLength(0);
        expect(s.treaties.map(x => x.status)).toEqual(['EXPIRED', 'CANCELLED', 'ACTIVE']);
    });

    it('si queda un solo comandante, gana', () => {
        let s = strip(newGame(), 'B', 'A');
        s = run(s, 'A', { type: 'SET_PRODUCTION_READY', ready: true });
        expect(s.winner?.id).toBe('A');
        expect(s.victoryType).toBe('last_standing');
        expect(s.deadline).toBeNull();
        expect(s.notifications.some(n => n.title === 'VICTORIA TOTAL')).toBe(true);
    });

    it('perder el último país en batalla elimina, también con defensa automática', () => {
        for (let seed = 1; seed <= 80; seed++) {
            let s = toAction(newGame(seed));
            const me = cur(s), foe = other(s);
            const atk = allAttacks(s)[0];
            // El rival se queda sólo con el país atacado.
            s = { ...s, owners: Object.fromEntries(Object.entries(s.owners).map(([r, o]) => [r, String(o) === foe && r !== atk.targetId ? me : o])) };
            s = run(s, me, { type: 'ATTACK', ...atk }, T0, seed);
            const best = [...s.battleState!.attackerHand].sort((a, b) => b.tier - a.tier).slice(0, 3).map(c => c.id);
            s = run(s, me, { type: 'BATTLE_COMMIT', cardIds: best });
            s = applyDeadlines(s, T0 + 61 * MIN, seededRandom(2));
            if (s.battleReports.at(-1)!.winner !== 'attacker') continue;
            expect(elim(s, foe)).toBe(true);
            expect(s.winner?.id).toBe(me);
            return;
        }
        throw new Error('ninguna semilla con conquista');
    });

    it('en vivo también queda eliminado', () => {
        let s = strip(game3(7, { ...DEFAULT_SETTINGS }), 'C', 'A');
        s = run(s, 'A', { type: 'SET_PRODUCTION_READY', ready: true });
        expect(elim(s, 'C')).toBe(true);
    });
});

describe('lo ya visto se guarda en el servidor', () => {
    it('un informe cerrado y el último aviso no vuelven en otro dispositivo', () => {
        let s = toAction(newGame());
        const attacker = cur(s), defender = other(s);
        s = launch(s, anAttack(s));
        const b = s.pendingDefenses[0];
        s = run(s, defender, { type: 'BATTLE_COMMIT', battleId: b.id, cardIds: b.defenderHand.slice(0, 3).map(c => c.id) });
        const rep = s.battleReports.at(-1)!.id;
        const last = s.notifications.at(-1)!.id;
        s = run(s, attacker, { type: 'MARK_SEEN', reportIds: [rep, 'inventado'], noticeId: last });
        expect(projectFor(s, attacker).seen).toEqual({ [attacker]: { reports: [rep], notice: last } });
        // El rival no ve lo de otro.
        expect(projectFor(s, defender).seen).toEqual({});
        // No retrocede.
        s = run(s, attacker, { type: 'MARK_SEEN', noticeId: 1 });
        expect(s.seen![attacker].notice).toBe(last);
    });
});

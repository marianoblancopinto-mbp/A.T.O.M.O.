import { describe, it, expect } from 'vitest';
import {
    createGame, DEFAULT_SETTINGS, executeCommand, projectFor, seededRandom, runBots, botCandidates, autoDefense,
    treatyValue, ownedRegions, sameId, type GameState, type Command,
} from '../index';

const T0 = Date.UTC(2026, 0, 1);
const BOTS = ['b1', 'b2', 'b3'];
const seats = [{ playerId: 'H', name: 'Humano' }, ...BOTS.map((id, i) => ({ playerId: id, name: `IA ${i + 1}` }))];

function newGame(pace: 'async' | 'live' = 'async', seed = 11): GameState {
    return createGame(seats, 'H', { ...DEFAULT_SETTINGS, pace, turnMinutes: 24 * 60 }, seededRandom(seed), T0);
}

function run(s: GameState, actor: string, cmd: Command, seed = 5): GameState {
    const r = executeCommand(s, actor, cmd, { random: seededRandom(seed), now: T0 });
    if (!r.ok) throw new Error(`${cmd.type}: ${r.reason}`);
    return r.state;
}

/** Lo que haría una persona que juega simple: se marca lista, defiende y pasa el turno. */
function humanStep(s: GameState): GameState | null {
    const v = projectFor(s, 'H');
    const pending = (v.pendingDefenses ?? []).find(b => sameId(b.defender.id, 'H'));
    if (pending) return run(s, 'H', { type: 'BATTLE_COMMIT', cardIds: autoDefense(pending).map(c => c.id), battleId: pending.id });
    // En vivo: elige su carta como lo haría un bot.
    if (s.battleState && sameId(s.battleState.defender.id, 'H') && s.battleState.phase === 'DEFENDER_SELECTION') {
        return run(s, 'H', botCandidates(v, 'H', seededRandom(1))[0]);
    }
    const offer = v.treaties.find(t => t.status === 'PENDING_APPROVAL' && sameId(t.targetPlayerId, 'H'));
    if (offer) return run(s, 'H', { type: 'RESPOND_TREATY', treatyId: offer.id, accept: false });
    if (s.roundPhase === 'PRODUCTION' && !s.productionReadyIds.includes('H')) return run(s, 'H', { type: 'SET_PRODUCTION_READY', ready: true });
    if (s.roundPhase === 'ACTION' && sameId(s.players[s.currentPlayerIndex].id, 'H') && !s.battleState) return run(s, 'H', { type: 'END_TURN' });
    return null;
}

function playRounds(s: GameState, years: number, seed = 1): GameState {
    const random = seededRandom(seed);
    const start = s.gameDate.getUTCFullYear();
    for (let guard = 0; guard < 2000 && s.gameDate.getUTCFullYear() < start + years && !s.winner; guard++) {
        const r = runBots(s, BOTS, { random, now: T0 });
        expect(r.steps).toBeLessThan(250);
        s = r.state;
        const next = humanStep(s);
        if (!next) throw new Error('nadie puede jugar: la partida se trabó');
        s = next;
    }
    return s;
}

describe('bots', () => {
    it('en el preturno producen y se marcan listos, y después esperan a la persona', () => {
        const { state, steps } = runBots(newGame(), BOTS, { random: seededRandom(2), now: T0 });
        expect(steps).toBeGreaterThan(0);
        expect([...state.productionReadyIds].sort()).toEqual([...BOTS].sort());
        expect(state.roundPhase).toBe('PRODUCTION');
        // Nada más que hacer hasta que la persona juegue.
        expect(runBots(state, BOTS, { random: seededRandom(3), now: T0 }).steps).toBe(0);
    });

    it('nunca juegan por la persona', () => {
        let s = run(runBots(newGame(), BOTS, { random: seededRandom(2), now: T0 }).state, 'H', { type: 'SET_PRODUCTION_READY', ready: true });
        s = runBots(s, BOTS, { random: seededRandom(4), now: T0 }).state;
        // Los bots juegan sus turnos hasta que le toca a la persona (o la persona tiene que defenderse).
        const humansTurn = sameId(s.players[s.currentPlayerIndex].id, 'H');
        const humanDefends = (s.pendingDefenses ?? []).some(b => sameId(b.defender.id, 'H'));
        expect(humansTurn || humanDefends).toBe(true);
        expect(botCandidates(projectFor(s, 'H'), 'H', seededRandom(1)).length).toBeGreaterThan(0); // la lógica sirve para cualquiera…
        expect(runBots(s, BOTS, { random: seededRandom(5), now: T0 }).steps).toBe(0); // …pero el conductor sólo mueve a los bots
    });

    it('una partida de varios años avanza sola, con ataques y conquistas', () => {
        const before = newGame();
        const neutralBefore = Object.values(before.owners).filter(o => o == null).length;
        const s = playRounds(before, 6);
        expect(s.gameDate.getUTCFullYear() >= before.gameDate.getUTCFullYear() + 6 || !!s.winner).toBe(true);
        const neutralAfter = Object.values(s.owners).filter(o => o == null).length;
        const botLand = BOTS.map(b => ownedRegions(s, b).length).reduce((a, b) => a + b, 0);
        const botLandBefore = BOTS.map(b => ownedRegions(before, b).length).reduce((a, b) => a + b, 0);
        expect(neutralAfter < neutralBefore || botLand > botLandBefore).toBe(true);
        expect(s.battleReports.length).toBeGreaterThan(0);
    }, 30_000); // simula 6 años: en CI puede pasar de 5 s

    it('también juegan en vivo (batalla ronda por ronda)', () => {
        const s = playRounds(newGame('live', 13), 3, 7);
        expect(s.battleState).toBeNull();
        expect(s.gameDate.getUTCFullYear()).toBeGreaterThanOrEqual(newGame('live', 13).gameDate.getUTCFullYear() + 3);
    });

    it('evalúan los tratados: aceptan lo que les conviene y rechazan lo que no', () => {
        const give = { clauses: [{ id: 'c', type: 'REGION_CESSION' as const, duration: -1, sourcePlayerId: 'H', targetPlayerId: 'b1', data: { regionId: 'x' } }] };
        const take = { clauses: [{ id: 'c', type: 'REGION_CESSION' as const, duration: -1, sourcePlayerId: 'b1', targetPlayerId: 'H', data: { regionId: 'x' } }] };
        expect(treatyValue(give, 'b1')).toBeGreaterThan(0);
        expect(treatyValue(take, 'b1')).toBeLessThan(0);

        let s = run(runBots(newGame(), BOTS, { random: seededRandom(2), now: T0 }).state, 'H', { type: 'SET_PRODUCTION_READY', ready: true });
        const region = ownedRegions(s, 'H')[0];
        s = run(s, 'H', { type: 'PROPOSE_TREATY', targetPlayerId: 'b1', clauses: [{ type: 'REGION_CESSION', duration: -1, sourcePlayerId: 'H', targetPlayerId: 'b1', data: { regionId: region } }] });
        s = runBots(s, BOTS, { random: seededRandom(8), now: T0 }).state;
        expect(s.treaties.find(t => sameId(t.creatorId, 'H'))?.status).toBe('PENDING_START');
    });

    it('cada paso es liviano', () => {
        const t = Date.now();
        playRounds(newGame('async', 17), 2, 3);
        expect(Date.now() - t).toBeLessThan(15_000);
    });
});

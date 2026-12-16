import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { AsyncGameService, ApiError, type Clock } from './service';
import { MemoryStore, PostgresStore, type GameStore } from './store';
import { handleApi } from './http';
import { validAttackSources, type GameState } from '@atomo/shared';

const T0 = Date.UTC(2026, 0, 1);
function clock(start = T0): Clock & { advance(ms: number): void } {
    let t = start; let seed = 1;
    return { now: () => t, random: () => ((seed = (seed * 16807) % 2147483647) / 2147483647), advance(ms) { t += ms; } };
}
const err = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as ApiError; } throw new Error('se esperaba error'); };

async function lobby(store: GameStore = new MemoryStore(), c = clock()) {
    const svc = new AsyncGameService(store, c);
    const anaAcc = await svc.createAccount('Ana', '1111');
    const betoAcc = await svc.createAccount('Beto', '2222');
    const host = await svc.create(anaAcc.token, { turnMinutes: 60 });
    const guest = await svc.join(host.view.gameId, betoAcc.token);
    return { svc, c, id: host.view.gameId, ana: host.token, beto: guest.token, anaAcc: anaAcc.token, betoAcc: betoAcc.token };
}

for (const [name, makeStore] of [
    ['memoria', () => new MemoryStore()],
    ['Postgres (PGlite)', () => new PostgresStore(new PGlite())],
] as const) {
    describe(`servicio de correspondencia · ${name}`, () => {
        it('crea, une y arranca la partida en modo correspondencia', async () => {
            const { svc, id, ana } = await lobby(makeStore());
            expect(id).toMatch(/^c[a-z0-9]{8}$/);
            const v = await svc.start(id, ana);
            expect(v.phase).toBe('playing');
            const st = v.state as any;
            expect(st.settings.pace).toBe('async');
            expect(st.deadline.kind).toBe('production');
        });

        it('cada jugador ve sólo su información', async () => {
            const { svc, id, ana, beto } = await lobby(makeStore());
            await svc.start(id, ana);
            const va = await svc.get(id, ana);
            const vb = await svc.get(id, beto);
            const mine = (v: any) => v.state.players.find((p: any) => p.id === v.you.playerId).secretMineralLocation;
            const theirs = (v: any) => v.state.players.find((p: any) => p.id !== v.you.playerId).secretMineralLocation;
            expect(mine(va)).toBeTruthy();
            expect(theirs(va)).toBeNull();
            expect(mine(vb)).toBeTruthy();
            expect(theirs(vb)).toBeNull();
        });

        it('cuentas con alias y PIN: crear, iniciar sesión y volver al asiento', async () => {
            const { svc, id, ana, beto, betoAcc } = await lobby(makeStore());
            // Datos inválidos o alias repetido (sin importar mayúsculas ni acentos).
            expect((await err(svc.createAccount('Caro', '12'))).status).toBe(400);
            expect((await err(svc.createAccount('Caro', undefined))).status).toBe(400);
            expect((await err(svc.createAccount('x', '1234'))).status).toBe(400);
            expect((await err(svc.createAccount(' BÉTO ', '9999'))).status).toBe(409);
            // Sin sesión no se crea ni se entra a una partida.
            expect((await err(svc.create(undefined, {}))).status).toBe(401);
            expect((await err(svc.join(id, 'x'.repeat(32)))).status).toBe(401);
            await svc.start(id, ana);
            // Beto inicia sesión en otro dispositivo y recupera su asiento con la partida empezada.
            expect((await err(svc.login('Beto', '1111'))).status).toBe(401);
            expect((await err(svc.login('Nadie', '1111'))).status).toBe(401);
            const session = await svc.login(' béto ', '2222');
            expect(session.alias).toBe('Beto');
            const me = await svc.me(session.token);
            expect(me.games.map(g => g.gameId)).toEqual([id]);
            expect(me.games[0].phase).toBe('playing');
            const back = await svc.join(id, session.token);
            const original = await svc.get(id, beto);
            expect(back.view.you.playerId).toBe(original.you.playerId);
            // Los dos dispositivos siguen andando, y el enlace personal de antes también.
            expect((await svc.get(id, back.token)).you.playerId).toBe(original.you.playerId);
            // Una cuenta nueva no puede sumarse a una partida empezada.
            const caro = await svc.createAccount('Caro', '3333');
            expect((await err(svc.join(id, caro.token))).status).toBe(409);
            expect((await svc.me(caro.token)).games).toEqual([]);
            // Cerrar sesión invalida sólo esa sesión.
            await svc.logout(session.token);
            expect((await err(svc.me(session.token))).status).toBe(401);
            expect((await svc.me(betoAcc)).alias).toBe('Beto');
        });

        it('el anfitrión termina la partida para todos, en el lobby o en juego', async () => {
            const { svc, id, ana, beto } = await lobby(makeStore());
            expect((await err(svc.end(id, beto))).status).toBe(403);
            const cancelled = await svc.end(id, ana);
            expect(cancelled.phase).toBe('finished');
            expect(cancelled.state).toBeNull();
            expect((await svc.get(id, beto)).phase).toBe('finished');
            expect((await err(svc.start(id, ana))).status).toBe(409);

            const other = await lobby(makeStore());
            await other.svc.start(other.id, other.ana);
            const ended = await other.svc.end(other.id, other.ana);
            expect(ended.phase).toBe('finished');
            expect((ended.state as any).gameOver).toBe(true);
            // Una vez terminada, las jugadas se rechazan.
            expect((await err(other.svc.command(other.id, other.beto, { type: 'END_TURN' }))).status).toBe(422);
        });

        it('rechaza credenciales ajenas o inventadas', async () => {
            const { svc, id } = await lobby(makeStore());
            expect((await err(svc.get(id, 'x'.repeat(32)))).status).toBe(403);
            expect((await err(svc.get(id, undefined))).status).toBe(401);
            expect((await err(svc.get('cnoexiste', 'x'.repeat(32)))).status).toBe(404);
        });

        it('sólo el anfitrión inicia; los comandos inválidos devuelven el motivo', async () => {
            const { svc, id, ana, beto } = await lobby(makeStore());
            expect((await err(svc.start(id, beto))).status).toBe(403);
            await svc.start(id, ana);
            const e = await err(svc.command(id, beto, { type: 'SET_OWNERS', owners: {} }));
            expect(e.status).toBe(422);
            expect(e.message).toMatch(/desconocido/);
        });

        it('al consultar se aplican los plazos vencidos y quedan guardados', async () => {
            const c = clock();
            const { svc, id, ana, beto } = await lobby(makeStore(), c);
            await svc.start(id, ana);
            c.advance(61 * 60_000);
            const v = await svc.get(id, beto);
            expect((v.state as any).roundPhase).toBe('ACTION');
            const again = await svc.get(id, ana);
            expect(again.version).toBe(v.version);
        });

        it('una ronda completa: ataque, defensa a mano, defensa y turno vencidos', async () => {
            const MIN = 60_000;
            const c = clock();
            const { svc, id, ana, beto } = await lobby(makeStore(), c);
            await svc.start(id, ana);
            await svc.command(id, ana, { type: 'SET_PRODUCTION_READY', ready: true });
            await svc.command(id, beto, { type: 'SET_PRODUCTION_READY', ready: true });
            const st = async (t: string) => (await svc.get(id, t)).state as GameState;
            let s = await st(ana);
            const me = String(s.players[s.currentPlayerIndex].id);
            const [atk, def] = (await svc.get(id, ana)).you.playerId === me ? [ana, beto] : [beto, ana];
            const enCurso = async (t: string) => (await st(t)).notifications.some(n => n.title === 'OFENSIVA EN CURSO');
            const attack = async () => {
                s = await st(atk);
                for (const target of Object.keys(s.owners)) {
                    if (String(s.owners[target]) === me || s.owners[target] == null) continue;
                    const src = validAttackSources(s, me, target);
                    if (!src.length) continue;
                    await svc.command(id, atk, { type: 'ATTACK', sourceId: src[0], targetId: target });
                    const hand = (await st(atk)).battleState!.attackerHand;
                    await svc.command(id, atk, { type: 'BATTLE_COMMIT', cardIds: hand.slice(0, 3).map(x => x.id) });
                    return;
                }
                throw new Error('sin ataques');
            };

            // Defensa a mano: el aviso aparece para el defensor y se va al resolver.
            await attack();
            expect((await st(def)).battleState!.phase).toBe('DEFENDER_COMMIT');
            expect(await enCurso(def)).toBe(true);
            const reports = (await st(def)).battleReports.length;
            const dHand = (await st(def)).battleState!.defenderHand;
            await svc.command(id, def, { type: 'BATTLE_COMMIT', cardIds: dHand.slice(0, 3).map(x => x.id) });
            s = await st(def);
            expect(s.battleState).toBeNull();
            expect(s.battleReports.length).toBe(reports + 1);
            expect(await enCurso(def)).toBe(false);

            // Defensa vencida: el sistema defiende solo al pasar el plazo.
            await attack();
            expect(await enCurso(def)).toBe(true);
            c.advance(61 * MIN);
            s = await st(def);
            expect(s.battleState).toBeNull();
            expect(s.battleReports.at(-1)!.autoDefense).toBe(true);
            expect(await enCurso(def)).toBe(false);

            // Turno vencido: pasa al otro jugador sin que nadie toque nada.
            c.advance(61 * MIN);
            s = await st(atk);
            expect(String(s.players[s.currentPlayerIndex].id)).not.toBe(me);
        });

        it('dos jugadas simultáneas no se pisan', async () => {
            const { svc, id, ana, beto } = await lobby(makeStore());
            await svc.start(id, ana);
            await Promise.all([
                svc.command(id, ana, { type: 'SET_PRODUCTION_READY', ready: true }),
                svc.command(id, beto, { type: 'SET_PRODUCTION_READY', ready: true }),
            ]);
            expect(((await svc.get(id, ana)).state as any).roundPhase).toBe('ACTION');
        });
    });
}

describe('rutas HTTP', () => {
    it('crea, consulta y rechaza rutas desconocidas', async () => {
        const svc = new AsyncGameService(new MemoryStore(), clock());
        const account = await handleApi(svc, { method: 'POST', path: '/api/accounts', body: { alias: 'Ana', pin: '1234' } });
        expect(account.status).toBe(201);
        const login = await handleApi(svc, { method: 'POST', path: '/api/sessions', body: { alias: 'ana', pin: '1234' } });
        expect(login.status).toBe(200);
        const session = (login.body as any).token;
        const created = await handleApi(svc, { method: 'POST', path: '/api/games', token: session, body: {} });
        expect(created.status).toBe(201);
        const { token, view } = created.body as any;
        const got = await handleApi(svc, { method: 'GET', path: `/api/games/${view.gameId}`, token, body: {} });
        expect(got.status).toBe(200);
        const me = await handleApi(svc, { method: 'GET', path: '/api/me', token: session, body: {} });
        expect((me.body as any).games).toHaveLength(1);
        expect((await handleApi(svc, { method: 'GET', path: '/api/nada', body: {} })).status).toBe(404);
        expect((await handleApi(svc, { method: 'GET', path: '/api/health', body: {} })).body).toEqual({ ok: true });
    });
});

describe('findDatabaseEnv', async () => {
    const { findDatabaseEnv } = await import('./runtime');
    it('prefiere los nombres estándar', () => {
        expect(findDatabaseEnv({ POSTGRES_URL: 'postgres://a', DATABASE_URL: 'postgres://b' })).toBe('DATABASE_URL');
    });
    it('acepta prefijos de integraciones y exige una URL postgres', () => {
        expect(findDatabaseEnv({ STORAGE_DATABASE_URL: 'postgresql://x' })).toBe('STORAGE_DATABASE_URL');
        expect(findDatabaseEnv({ OTHER_DATABASE_URL: 'mysql://x' })).toBeNull();
        expect(findDatabaseEnv({})).toBeNull();
    });
});

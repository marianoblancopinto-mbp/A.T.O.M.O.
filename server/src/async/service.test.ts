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
    const host = await svc.create('Ana', { turnMinutes: 60 }, '1111');
    const guest = await svc.join(host.view.gameId, 'Beto', '2222');
    return { svc, c, id: host.view.gameId, ana: host.token, beto: guest.token };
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

        it('alias y PIN: se elige al entrar y con él se recupera el asiento', async () => {
            const { svc, id, ana, beto } = await lobby(makeStore());
            expect((await err(svc.join(id, 'Caro', '12'))).status).toBe(400);
            expect((await err(svc.join(id, 'Caro', undefined))).status).toBe(400);
            expect((await err(svc.create('Dani', {}, 'abcd'))).status).toBe(400);
            await svc.start(id, ana);
            // Beto vuelve desde otro dispositivo: mismo alias (sin importar mayúsculas ni acentos) y su PIN.
            const back = await svc.join(id, ' béto ', '2222');
            expect(back.view.phase).toBe('playing');
            const original = await svc.get(id, beto);
            expect(back.view.you.playerId).toBe(original.you.playerId);
            // Los dos dispositivos siguen andando, y el enlace personal de antes también.
            expect((await svc.get(id, back.token)).you.playerId).toBe(original.you.playerId);
            // PIN equivocado o alias de otro: no entra.
            expect((await err(svc.join(id, 'Beto', '1111'))).status).toBe(403);
            expect((await err(svc.join(id, 'Ana', '2222'))).status).toBe(403);
            // Un alias nuevo no puede sumarse a una partida empezada.
            expect((await err(svc.join(id, 'Caro', '3333'))).status).toBe(409);
            // El anfitrión recupera su asiento y sigue siendo anfitrión.
            const host = await svc.join(id, 'ana', '1111');
            expect(host.view.you.isHost).toBe(true);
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
        const created = await handleApi(svc, { method: 'POST', path: '/api/games', body: { name: 'Ana', pin: '1234' } });
        expect(created.status).toBe(201);
        const { token, view } = created.body as any;
        const got = await handleApi(svc, { method: 'GET', path: `/api/games/${view.gameId}`, token, body: {} });
        expect(got.status).toBe(200);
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

/**
 * Servicio de partidas por correspondencia. Independiente del transporte: lo
 * usan la función de Vercel y el servidor local de desarrollo.
 *
 * Cada operación: carga la partida, identifica al jugador por su token,
 * aplica los plazos vencidos, ejecuta y guarda con control de versión.
 */

import {
    createGame, executeCommand, projectFor, applyDeadlines, sanitizeSettings, rollProxyWarCountry, runBots,
    DEFAULT_SETTINGS, MAX_PLAYERS, MIN_PLAYERS, type GameSettings, type GameState,
} from '@atomo/shared';
import type { GameStore, StoredGame } from './store';
import {
    hashToken, newToken, newPlayerId, newGameId, serializeState, deserializeState,
    isValidPin, hashPin, newSalt, aliasKey, newSessionToken, sessionKey, isDevKey, DEV_ALIAS, DEV_PIN,
    type Account, type AsyncGameRecord, type AsyncSeat,
} from './record';

export class ApiError extends Error {
    constructor(public status: number, message: string) { super(message); }
}

export interface Clock { now(): number; random(): number }
export const systemClock: Clock = { now: () => Date.now(), random: Math.random };

export interface GameView {
    gameId: string;
    phase: AsyncGameRecord['phase'];
    you: { playerId: string; isHost: boolean };
    lobby: { players: { playerId: string; name: string; isHost: boolean }[]; settings: GameSettings };
    /** Vista proyectada para este jugador (gameDate en epoch ms). null en el lobby. */
    state: unknown | null;
    version: number;
}

const cleanName = (v: unknown) =>
    (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) : '') || 'Comandante';

const MAX_RETRIES = 4;
/** Cuántos dispositivos extra puede tener un asiento (al pasarse, se olvida el más viejo). */
const MAX_EXTRA_TOKENS = 8;
/** Cuántas sesiones abiertas guarda una cuenta (al pasarse, se cierra la más vieja). */
const MAX_SESSIONS = 10;

function requirePin(pin: unknown): string {
    if (!isValidPin(pin)) throw new ApiError(400, 'El PIN tiene que ser de 4 a 6 números.');
    return pin;
}

function requireAlias(alias: unknown): string {
    const a = typeof alias === 'string' ? alias.replace(/[\u0000-\u001f]/g, '').trim().replace(/\s+/g, ' ').slice(0, 24) : '';
    if (aliasKey(a).length < 2) throw new ApiError(400, 'Elegí un alias de al menos 2 letras.');
    return a;
}

export interface AccountGame {
    gameId: string;
    phase: AsyncGameRecord['phase'];
    players: string[];
    isHost: boolean;
    yourTurn: boolean;
    createdAt: number;
}

export class AsyncGameService {
    constructor(private store: GameStore, private clock: Clock = systemClock) {}

    // ------------------------------------------------------------ helpers

    private async load(id: unknown): Promise<StoredGame> {
        if (typeof id !== 'string' || !/^c[a-z0-9]{6,20}$/.test(id)) throw new ApiError(404, 'Partida inexistente.');
        const found = await this.store.get(id);
        if (!found) throw new ApiError(404, 'Partida inexistente.');
        return found;
    }

    private seatFor(record: AsyncGameRecord, token: unknown): AsyncSeat {
        if (typeof token !== 'string' || token.length < 16) throw new ApiError(401, 'Falta tu credencial de jugador.');
        const h = hashToken(token);
        const seat = record.seats.find(s => s.tokenHash === h || s.tokenHashes?.includes(h));
        if (!seat) throw new ApiError(403, 'Credencial inválida para esta partida.');
        return seat;
    }

    private view(record: AsyncGameRecord, seat: AsyncSeat, version: number): GameView {
        const state = record.state ? deserializeState(record.state) : null;
        const projected = state ? projectFor(state, seat.playerId) : null;
        return {
            gameId: record.id,
            phase: record.phase,
            you: { playerId: seat.playerId, isHost: seat.playerId === record.hostId },
            lobby: {
                players: record.seats.map(s => ({ playerId: s.playerId, name: s.name, isHost: s.playerId === record.hostId })),
                settings: record.settings,
            },
            state: projected ? serializeState(projected) : null,
            version,
        };
    }

    /**
     * Lee-modifica-escribe con reintento: si otro pedido guardó en el medio,
     * vuelve a cargar y reaplica `mutate` sobre el estado nuevo.
     */
    private async mutate(id: string, mutate: (r: AsyncGameRecord) => AsyncGameRecord | null): Promise<{ record: AsyncGameRecord; version: number }> {
        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            const { record, version } = await this.load(id);
            const next = mutate(structuredClone(record));
            if (!next) return { record, version };
            if (await this.store.update(next, version)) return { record: next, version: version + 1 };
        }
        throw new ApiError(409, 'La partida está muy concurrida: probá de nuevo.');
    }

    /** Aplica plazos vencidos al registro (no guarda). null si no cambió nada. */
    private withDeadlines(record: AsyncGameRecord): AsyncGameRecord | null {
        if (record.phase !== 'playing' || !record.state) return null;
        const state = deserializeState(record.state);
        const next = applyDeadlines(state, this.clock.now(), this.clock.random);
        if (next === state) return null;
        return { ...record, state: serializeState(next), phase: next.winner || next.gameOver ? 'finished' : 'playing' };
    }

    /** Hace jugar a las IAs de la partida hasta que esperen a una persona. null si no hicieron nada. */
    private withBots(record: AsyncGameRecord): AsyncGameRecord | null {
        const bots = record.seats.filter(s => s.bot).map(s => s.playerId);
        if (!bots.length || record.phase !== 'playing' || !record.state) return null;
        const { state, steps } = runBots(deserializeState(record.state), bots, { random: this.clock.random, now: this.clock.now() });
        if (!steps) return null;
        return { ...record, state: serializeState(state), phase: state.winner || state.gameOver ? 'finished' : 'playing' };
    }

    /** Plazos vencidos y después las IAs. null si no cambió nada. */
    private advance(record: AsyncGameRecord): AsyncGameRecord | null {
        const afterDeadlines = this.withDeadlines(record);
        const base = afterDeadlines ?? record;
        return this.withBots(base) ?? afterDeadlines;
    }

    // ------------------------------------------------------------ cuentas

    /** Cuenta dueña de un token de sesión. */
    private async accountFor(token: unknown): Promise<Account> {
        const key = typeof token === 'string' && token.length >= 16 ? sessionKey(token) : null;
        const found = key ? await this.store.getAccount(key) : null;
        if (!found || !found.account.sessions.includes(hashToken(token as string))) {
            throw new ApiError(401, 'Tu sesión venció: entrá de nuevo con tu alias y tu PIN.');
        }
        return found.account;
    }

    private async openSession(key: string): Promise<string> {
        const token = newSessionToken(key);
        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            const found = await this.store.getAccount(key);
            if (!found) break;
            const account = { ...found.account, sessions: [...found.account.sessions, hashToken(token)].slice(-MAX_SESSIONS) };
            if (await this.store.updateAccount(account, found.version)) return token;
        }
        throw new ApiError(409, 'No se pudo abrir la sesión: probá de nuevo.');
    }

    async createAccount(alias: unknown, pin: unknown) {
        const name = requireAlias(alias);
        const code = requirePin(pin);
        const salt = newSalt();
        const key = aliasKey(name);
        if (isDevKey(key)) throw new ApiError(409, 'Ese alias ya existe. Si es tuyo, iniciá sesión; si no, elegí otro.');
        const token = newSessionToken(key);
        const account: Account = { id: newPlayerId(), alias: name, key, salt, pinHash: hashPin(salt, code), sessions: [hashToken(token)], createdAt: this.clock.now() };
        if (!(await this.store.insertAccount(account))) throw new ApiError(409, 'Ese alias ya existe. Si es tuyo, iniciá sesión; si no, elegí otro.');
        return { token, alias: name };
    }

    /** La cuenta Dev se crea sola la primera vez que alguien entra con su alias y su PIN. */
    private async ensureDevAccount(key: string, pin: unknown) {
        if (!isDevKey(key) || pin !== DEV_PIN || (await this.store.getAccount(key))) return;
        const salt = newSalt();
        await this.store.insertAccount({ id: newPlayerId(), alias: DEV_ALIAS, key, salt, pinHash: hashPin(salt, DEV_PIN), sessions: [], createdAt: this.clock.now() });
    }

    async login(alias: unknown, pin: unknown) {
        const key = aliasKey(typeof alias === 'string' ? alias : '');
        if (key) await this.ensureDevAccount(key, pin);
        const found = key ? await this.store.getAccount(key) : null;
        if (!found || !isValidPin(pin) || found.account.pinHash !== hashPin(found.account.salt, pin)) {
            throw new ApiError(401, 'Alias o PIN incorrectos.');
        }
        return { token: await this.openSession(key), alias: found.account.alias };
    }

    async logout(token: unknown) {
        const account = await this.accountFor(token);
        const h = hashToken(token as string);
        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            const found = await this.store.getAccount(account.key);
            if (!found) return { ok: true };
            const next = { ...found.account, sessions: found.account.sessions.filter(s => s !== h) };
            if (await this.store.updateAccount(next, found.version)) return { ok: true };
        }
        return { ok: true };
    }

    /** La cuenta y sus partidas por correspondencia. */
    async me(token: unknown): Promise<{ alias: string; isDev: boolean; games: AccountGame[] }> {
        const account = await this.accountFor(token);
        const games = (await this.store.gamesOf(account.id)).map(r => {
            const seat = r.seats.find(s => s.accountId === account.id)!;
            const state = r.state ? deserializeState(r.state) : null;
            const current = state?.players[state.currentPlayerIndex];
            return {
                gameId: r.id,
                phase: r.phase,
                players: r.seats.map(s => s.name),
                isHost: seat.playerId === r.hostId,
                yourTurn: r.phase === 'playing' && !!current && String(current.id) === seat.playerId,
                createdAt: r.createdAt,
            };
        });
        return { alias: account.alias, isDev: isDevKey(account.key), games };
    }

    // ------------------------------------------------------------ operaciones

    /**
     * Crea una partida. Con `bots` (sólo la cuenta Dev, por ahora): se sientan
     * esas IAs y la partida empieza enseguida, sin lobby.
     */
    async create(accountToken: unknown, settings: unknown, bots: unknown = 0) {
        const account = await this.accountFor(accountToken);
        const botCount = typeof bots === 'number' && Number.isInteger(bots) ? bots : 0;
        if (botCount !== 0) {
            if (!isDevKey(account.key)) throw new ApiError(403, 'Por ahora sólo la cuenta Dev juega contra IAs.');
            if (botCount < 1 || botCount > MAX_PLAYERS - 1) throw new ApiError(400, `Elegí de 1 a ${MAX_PLAYERS - 1} IAs.`);
        }
        const playerId = newPlayerId();
        const token = newToken();
        const id = newGameId();
        const base: GameSettings = { ...DEFAULT_SETTINGS, pace: 'async', proxyWarCountry: rollProxyWarCountry(this.clock.random) };
        let record: AsyncGameRecord = {
            id,
            phase: 'lobby',
            seats: [{ playerId, name: cleanName(account.alias), tokenHash: hashToken(token), accountId: account.id }],
            hostId: playerId,
            settings: { ...sanitizeSettings(settings, base), pace: 'async' },
            state: null,
            createdAt: this.clock.now(),
        };
        if (botCount > 0) {
            for (let i = 1; i <= botCount; i++) {
                record.seats.push({ playerId: newPlayerId(), name: `IA ${i}`, tokenHash: hashToken(newToken()), bot: true });
            }
            const state = createGame(record.seats.map(s => ({ playerId: s.playerId, name: s.name })), playerId, record.settings, this.clock.random, this.clock.now());
            record = { ...record, phase: 'playing', state: serializeState(state) };
            record = this.withBots(record) ?? record;
        }
        await this.store.insert(record);
        return { token, view: this.view(record, record.seats[0], 1) };
    }

    /**
     * Entrar a una partida con la cuenta. Si la cuenta ya tiene asiento ahí, es
     * el mismo jugador volviendo (otro dispositivo, otra sesión): recupera su
     * asiento aunque la partida ya haya empezado. Si no, toma uno en el lobby.
     */
    async join(id: string, accountToken: unknown) {
        const account = await this.accountFor(accountToken);
        const token = newToken();
        const newId = newPlayerId();
        let seatId = newId;
        const { record, version } = await this.mutate(id, r => {
            const existing = r.seats.find(s => s.accountId === account.id);
            if (existing) {
                seatId = existing.playerId;
                existing.tokenHashes = [...(existing.tokenHashes ?? []), hashToken(token)].slice(-MAX_EXTRA_TOKENS);
                return r;
            }
            if (r.phase !== 'lobby') throw new ApiError(409, 'La partida ya empezó: sólo pueden volver a entrar sus jugadores.');
            if (r.seats.length >= MAX_PLAYERS) throw new ApiError(409, 'La partida está completa.');
            if (r.seats.some(s => aliasKey(s.name) === account.key)) throw new ApiError(409, 'Ya hay un jugador con ese alias en esta partida.');
            r.seats.push({ playerId: newId, name: cleanName(account.alias), tokenHash: hashToken(token), accountId: account.id });
            return r;
        });
        return { token, view: this.view(record, record.seats.find(s => s.playerId === seatId)!, version) };
    }

    async get(id: string, token: unknown) {
        const loaded = await this.load(id);
        const seat = this.seatFor(loaded.record, token);
        // Al consultar se aplican los plazos vencidos (y se guardan para todos).
        const { record, version } = this.advance(loaded.record)
            ? await this.mutate(id, r => this.advance(r))
            : loaded;
        return this.view(record, seat, version);
    }

    async updateSettings(id: string, token: unknown, settings: unknown) {
        let seat!: AsyncSeat;
        const { record, version } = await this.mutate(id, r => {
            seat = this.seatFor(r, token);
            if (seat.playerId !== r.hostId) throw new ApiError(403, 'Sólo el anfitrión puede cambiar la configuración.');
            if (r.phase !== 'lobby') throw new ApiError(409, 'La partida ya empezó.');
            r.settings = { ...sanitizeSettings(settings, r.settings), pace: 'async' };
            return r;
        });
        return this.view(record, seat, version);
    }

    async start(id: string, token: unknown) {
        let seat!: AsyncSeat;
        const { record, version } = await this.mutate(id, r => {
            seat = this.seatFor(r, token);
            if (seat.playerId !== r.hostId) throw new ApiError(403, 'Sólo el anfitrión puede iniciar la partida.');
            if (r.phase !== 'lobby') throw new ApiError(409, 'La partida ya empezó.');
            if (r.seats.length < MIN_PLAYERS) throw new ApiError(409, `Se necesitan al menos ${MIN_PLAYERS} jugadores.`);
            const state: GameState = createGame(r.seats.map(s => ({ playerId: s.playerId, name: s.name })), r.hostId, r.settings, this.clock.random, this.clock.now());
            const started: AsyncGameRecord = { ...r, phase: 'playing', state: serializeState(state) };
            return this.withBots(started) ?? started;
        });
        return this.view(record, seat, version);
    }

    /**
     * El anfitrión termina la partida para todos. En el lobby la cancela; en
     * juego es lo mismo que el comando END_GAME. Nadie queda adentro: al abrirla
     * se ve que terminó y se vuelve al menú.
     */
    async end(id: string, token: unknown) {
        let seat!: AsyncSeat;
        const { record, version } = await this.mutate(id, r => {
            seat = this.seatFor(r, token);
            if (seat.playerId !== r.hostId) throw new ApiError(403, 'Sólo el anfitrión puede terminar la partida.');
            if (r.phase === 'finished') return null;
            if (r.phase === 'lobby' || !r.state) return { ...r, phase: 'finished' };
            const result = executeCommand(deserializeState(r.state), seat.playerId, { type: 'END_GAME' }, { random: this.clock.random, now: this.clock.now() });
            if (!result.ok) throw new ApiError(422, result.reason);
            return { ...r, state: serializeState(result.state), phase: 'finished' };
        });
        return this.view(record, seat, version);
    }

    async command(id: string, token: unknown, command: unknown) {
        let seat!: AsyncSeat;
        const { record, version } = await this.mutate(id, r => {
            seat = this.seatFor(r, token);
            if (r.phase === 'lobby' || !r.state) throw new ApiError(409, 'La partida no empezó.');
            const result = executeCommand(deserializeState(r.state), seat.playerId, command, { random: this.clock.random, now: this.clock.now() });
            if (!result.ok) throw new ApiError(422, result.reason);
            const next: AsyncGameRecord = { ...r, state: serializeState(result.state), phase: result.state.winner || result.state.gameOver ? 'finished' : 'playing' };
            // Las IAs responden en el mismo pedido.
            return this.withBots(next) ?? next;
        });
        return this.view(record, seat, version);
    }
}

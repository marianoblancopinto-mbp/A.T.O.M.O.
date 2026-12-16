/**
 * Registro persistido de una partida por correspondencia: lo que se guarda en
 * la base. El estado de juego se guarda COMPLETO (con secretos); sólo sale de
 * acá proyectado para cada jugador.
 */

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { toGameDate, initialState, type GameSettings, type GameState } from '@atomo/shared';

export interface AsyncSeat {
    playerId: string;
    name: string;
    /** sha256 del token. El token en sí sólo lo conoce el jugador. */
    tokenHash: string;
    /** Tokens extra, entregados al volver a entrar con la cuenta (otro dispositivo). */
    tokenHashes?: string[];
    /** Cuenta (alias + PIN) dueña del asiento. Falta en asientos de antes de las cuentas. */
    accountId?: string;
    /** Asiento jugado por una IA (engine/bot): nadie tiene su token, juega el servidor. */
    bot?: boolean;
}

/**
 * Cuenta de jugador: un alias y un PIN, nada más (sin email ni datos
 * personales). El alias es único sin importar mayúsculas, acentos ni espacios.
 */
export interface Account {
    id: string;
    alias: string;
    /** Alias normalizado: la clave única. */
    key: string;
    salt: string;
    pinHash: string;
    /** Hashes de las sesiones abiertas (una por inicio de sesión, las más nuevas). */
    sessions: string[];
    createdAt: number;
}

export interface AsyncGameRecord {
    id: string;
    phase: 'lobby' | 'playing' | 'finished';
    seats: AsyncSeat[];
    hostId: string;
    settings: GameSettings;
    /** GameState serializado (gameDate como número). null en el lobby. */
    state: unknown | null;
    createdAt: number;
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const newToken = () => randomBytes(24).toString('base64url');
/** PIN: 4 a 6 números. No es una contraseña fuerte: alcanza para un juego entre conocidos. */
export const isValidPin = (pin: unknown): pin is string => typeof pin === 'string' && /^\d{4,6}$/.test(pin);
export const hashPin = (salt: string, pin: string) => createHash('sha256').update(`${salt}:${pin}`).digest('hex');
export const newSalt = () => randomBytes(12).toString('base64url');
/** Alias comparable: sin mayúsculas, acentos ni espacios de más. */
export const aliasKey = (alias: string) =>
    alias.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
/** Token de sesión de una cuenta: "<clave en base64url>.<secreto>". En la base sólo queda el hash. */
export const newSessionToken = (key: string) => `${Buffer.from(key, 'utf8').toString('base64url')}.${newToken()}`;
export const sessionKey = (token: string) => {
    const dot = token.indexOf('.');
    if (dot <= 0) return null;
    try { return Buffer.from(token.slice(0, dot), 'base64url').toString('utf8'); } catch { return null; }
};
export const newPlayerId = () => randomUUID();

/** Cuenta de pruebas pedida por Mariano (2026-12-16): alias Dev, PIN 0000. Puede jugar contra IAs. */
export const DEV_ALIAS = 'Dev';
export const DEV_PIN = '0000';
export const isDevKey = (key: string) => key === aliasKey(DEV_ALIAS);

/** Id corto y legible; empieza con "c" (correspondencia) para distinguirlo de las salas en vivo. */
export function newGameId(): string {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = randomBytes(8);
    return 'c' + Array.from(bytes, b => alphabet[b % alphabet.length]).join('');
}

export function serializeState(state: GameState): unknown {
    return { ...state, gameDate: state.gameDate.getTime() };
}

export function deserializeState(raw: unknown): GameState {
    const s = raw as GameState & { gameDate: unknown };
    return { ...initialState, ...s, gameDate: toGameDate(s.gameDate) };
}

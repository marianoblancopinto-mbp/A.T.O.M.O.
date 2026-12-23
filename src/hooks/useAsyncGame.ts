/**
 * useAsyncGame — transporte de las partidas por CORRESPONDENCIA.
 *
 * Misma interfaz que useColyseus, pero por HTTP: cada jugada es un pedido a
 * /api y la vista se refresca consultando cada cierto tiempo mientras la
 * pestaña está visible. La partida vive en la base de datos, no en el
 * dispositivo: se puede cerrar todo y volver días después.
 *
 * Identidad: cada jugador tiene una cuenta (alias + PIN, ver useAccount). Con
 * la sesión abierta se crea una partida o se entra a una; el servidor entrega
 * entonces un token del asiento. Todo se guarda en sessionStorage: dura lo que
 * la pestaña, así que al abrir el navegador de nuevo nadie entra solo. El
 * "enlace personal" (/?partida=<id>#t=<token>) sigue abriendo el asiento.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Command, GameSettings } from '@atomo/shared';
import type { LobbyPlayer } from './useColyseus';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const POLL_MS = 15_000;

interface View {
    gameId: string;
    phase: 'lobby' | 'playing' | 'finished';
    you: { playerId: string; isHost: boolean };
    lobby: { players: LobbyPlayer[]; settings: GameSettings };
    state: unknown;
    version: number;
}

// ?seat=X separa el almacenamiento (igual que en vivo). Con sessionStorage cada
// pestaña ya tiene el suyo; se mantiene para no cambiar las claves. No da ningún
// privilegio: la identidad sigue siendo el token que entrega el servidor.
const SEAT_NS = (() => {
    try { return new URLSearchParams(window.location.search).get('seat') || ''; } catch { return ''; }
})();
export const storageKey = (k: string, seat = SEAT_NS) => (seat ? `seat_${seat}_${k}` : k);

export const store = {
    get: (k: string) => { try { return sessionStorage.getItem(storageKey(k)); } catch { return null; } },
    set: (k: string, v: string) => { try { sessionStorage.setItem(storageKey(k), v); } catch { /* sin storage */ } },
    del: (k: string) => { try { sessionStorage.removeItem(storageKey(k)); } catch { /* sin storage */ } },
};
const tokenKey = (id: string) => `atomo_async_token_${id}`;
const forgetGame = (id: string) => store.del(tokenKey(id));

/** Toma el enlace personal (?partida=…#t=…) si viene en la URL y lo guarda. */
function consumePersonalLink(): string | null {
    try {
        const url = new URL(window.location.href);
        const id = url.searchParams.get('partida');
        const token = new URLSearchParams(url.hash.slice(1)).get('t');
        if (id && token) {
            store.set(tokenKey(id), token);
            url.searchParams.delete('partida');
            url.hash = '';
            window.history.replaceState(null, '', url.toString());
            return id;
        }
    } catch { /* URL inválida */ }
    return null;
}

export async function call(path: string, init: { method?: string; token?: string | null; body?: unknown } = {}) {
    const res = await fetch(`${API}${path}`, {
        method: init.method ?? 'GET',
        headers: {
            ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `Error ${res.status}`), { status: res.status });
    return data;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const errStatus = (e: unknown) => (e as { status?: number })?.status;

export const isAsyncGameId = (code: string) => /^c[a-z0-9]{6,20}$/.test(code.trim());

export const useAsyncGame = () => {
    const [gameId, setGameId] = useState<string | null>(null);
    const [view, setView] = useState<View | null>(null);
    const [status, setStatus] = useState<'IDLE' | 'CONNECTING' | 'CONNECTED' | 'PLAYING' | 'ERROR'>('IDLE');
    const [error, setError] = useState<string | null>(null);
    const onStateRef = useRef<((state: unknown) => void) | null>(null);
    const versionRef = useRef(-1);
    const tokenRef = useRef<string | null>(null);

    const apply = useCallback((v: View) => {
        // Cancelada en el lobby: no hay nada que mostrar; se vuelve al menú con un aviso.
        if (v.phase === 'finished' && !v.state) {
            store.del('atomo_async_current'); forgetGame(v.gameId);
            setView(null); setGameId(null); tokenRef.current = null; versionRef.current = -1;
            setStatus('IDLE');
            setError('Esa partida la canceló el anfitrión antes de empezar.');
            return;
        }
        setView(v);
        setGameId(v.gameId);
        setStatus(v.phase === 'lobby' ? 'CONNECTED' : 'PLAYING');
        if (v.state && v.version !== versionRef.current) {
            versionRef.current = v.version;
            onStateRef.current?.(v.state);
        }
    }, []);

    const open = useCallback(async (id: string) => {
        const token = store.get(tokenKey(id));
        if (!token) return false;
        tokenRef.current = token;
        setStatus('CONNECTING');
        try {
            apply(await call(`/games/${id}`, { token }));
            store.set('atomo_async_current', id);
            return true;
        } catch (e) {
            setError(errMsg(e));
            setStatus('ERROR');
            if (errStatus(e) === 403 || errStatus(e) === 404) { forgetGame(id); store.del('atomo_async_current'); }
            return false;
        }
    }, [apply]);

    // Al montar: enlace personal, o la partida abierta en esta misma pestaña (recargar no te saca).
    useEffect(() => {
        const fromLink = consumePersonalLink();
        const id = fromLink ?? store.get('atomo_async_current');
        // Diferido: no actualizar estado sincrónicamente dentro del efecto.
        if (id) queueMicrotask(() => { void open(id); });
    }, [open]);

    // Refresco periódico mientras la pestaña está visible.
    useEffect(() => {
        if (!gameId) return;
        const refresh = () => {
            if (document.visibilityState !== 'visible' || !tokenRef.current) return;
            call(`/games/${gameId}`, { token: tokenRef.current }).then(apply).catch(() => { /* se reintenta en el próximo ciclo */ });
        };
        const timer = setInterval(refresh, POLL_MS);
        document.addEventListener('visibilitychange', refresh);
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
    }, [gameId, apply]);

    const enter = useCallback((token: string, v: View) => {
        tokenRef.current = token;
        store.set(tokenKey(v.gameId), token);
        store.set('atomo_async_current', v.gameId);
        apply(v);
    }, [apply]);

    /** Crea una partida con la sesión de la cuenta (el nombre en la partida es el alias). */
    /** Con `bots` (cuenta Dev): la partida arranca ya, contra esas IAs. */
    const createGame = useCallback(async (session: string | null, settings?: Partial<GameSettings>, bots = 0) => {
        setStatus('CONNECTING'); setError(null);
        try {
            const { token, view: v } = await call('/games', { method: 'POST', token: session, body: bots ? { settings, bots } : { settings } });
            enter(token, v);
            return v.gameId as string;
        } catch (e) { setError(errMsg(e)); setStatus('ERROR'); return null; }
    }, [enter]);

    /** Entra a una partida con la sesión: toma asiento en el lobby o vuelve al suyo. */
    const joinGame = useCallback(async (id: string, session: string | null) => {
        id = id.trim();
        if (store.get(tokenKey(id)) && await open(id)) return true; // ya tengo asiento abierto en esta pestaña
        setStatus('CONNECTING'); setError(null);
        try {
            const { token, view: v } = await call(`/games/${id}/join`, { method: 'POST', token: session, body: {} });
            enter(token, v);
            return true;
        } catch (e) { setError(errMsg(e)); setStatus('ERROR'); return false; }
    }, [enter, open]);

    const post = useCallback(async (action: string, body: unknown, quiet = false) => {
        if (!gameId || !tokenRef.current) return;
        if (!quiet) setError(null);
        try { apply(await call(`/games/${gameId}/${action}`, { method: 'POST', token: tokenRef.current, body })); }
        catch (e) { if (!quiet) setError(errMsg(e)); }
    }, [gameId, apply]);

    const startGame = useCallback(() => { void post('start', {}); }, [post]);
    /** Sólo anfitrión: termina la partida para todos (en el lobby, la cancela). */
    const endGame = useCallback(() => { void post('end', {}); }, [post]);
    const updateSettings = useCallback((settings: Partial<GameSettings>) => { void post('settings', { settings }); }, [post]);
    /** `quiet`: órdenes de la interfaz (marcar visto) que no borran ni muestran errores. */
    const sendCommand = useCallback((command: Command, quiet = false) => { void post('command', { command }, quiet); }, [post]);

    const leaveGame = useCallback(() => {
        store.del('atomo_async_current');
        setGameId(null); setView(null); setStatus('IDLE'); versionRef.current = -1; tokenRef.current = null;
    }, []);

    const personalLink = useCallback(() => {
        if (!gameId || !tokenRef.current) return null;
        return `${window.location.origin}/?partida=${gameId}#t=${tokenRef.current}`;
    }, [gameId]);

    return {
        mode: 'async' as const,
        gameId,
        playerId: view?.you.playerId ?? null,
        isHost: !!view?.you.isHost,
        connectionStatus: status,
        error,
        clearError: useCallback(() => setError(null), []),
        lobbyPlayers: view?.lobby.players ?? [],
        gameSettings: view?.lobby.settings ?? null,
        createGame,
        joinGame,
        openGame: open,
        startGame,
        endGame,
        updateSettings,
        sendCommand,
        leaveGame,
        personalLink,
        setOnStateReceived: useCallback((cb: (state: unknown) => void) => { onStateRef.current = cb; }, []),
    };
};

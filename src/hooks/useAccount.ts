/**
 * useAccount — la cuenta del jugador: un alias y un PIN, nada más.
 *
 * Pedido de Mariano (D11): sin email ni datos personales, una pantalla para
 * crear la cuenta y otra para iniciar sesión. La sesión se guarda en
 * sessionStorage: dura lo que la pestaña, así que al abrir el navegador de
 * nuevo hay que entrar otra vez (nadie queda "inicializado" solo).
 */

import { useCallback, useEffect, useState } from 'react';
import { call, store } from './useAsyncGame';

export interface AccountGame {
    gameId: string;
    phase: 'lobby' | 'playing' | 'finished';
    players: string[];
    isHost: boolean;
    yourTurn: boolean;
    createdAt: number;
}

interface Session { alias: string; token: string }

const SESSION_KEY = 'atomo_account';
export const isValidPin = (pin: string) => /^\d{4,6}$/.test(pin);

function readSession(): Session | null {
    try { const s = JSON.parse(store.get(SESSION_KEY) || 'null'); return s?.alias && s?.token ? s : null; } catch { return null; }
}

const message = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo conectar con el servidor.');

export const useAccount = () => {
    const [session, setSession] = useState<Session | null>(readSession);
    const [games, setGames] = useState<AccountGame[]>([]);
    /** Cuenta de pruebas (Dev): puede jugar contra IAs. Lo dice el servidor. */
    const [isDev, setIsDev] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const save = (s: Session | null) => {
        if (s) store.set(SESSION_KEY, JSON.stringify(s)); else store.del(SESSION_KEY);
        setSession(s);
    };

    const refreshGames = useCallback(async () => {
        const s = readSession();
        if (!s) return;
        try {
            const me = await call('/me', { token: s.token });
            setGames(me.games ?? []);
            setIsDev(!!me.isDev);
        } catch (e) {
            // Sesión vencida o cerrada desde otro lado: volver a la pantalla de entrada.
            if ((e as { status?: number }).status === 401) { store.del(SESSION_KEY); setSession(null); }
        }
    }, []);

    useEffect(() => {
        if (session) queueMicrotask(() => { void refreshGames(); });
    }, [session, refreshGames]);

    const enter = useCallback(async (kind: 'create' | 'login', alias: string, pin: string) => {
        setError(null);
        if (alias.trim().length < 2) { setError('Elegí un alias de al menos 2 letras.'); return false; }
        if (!isValidPin(pin)) { setError('El PIN tiene que ser de 4 a 6 números.'); return false; }
        setBusy(true);
        try {
            const r = await call(kind === 'create' ? '/accounts' : '/sessions', { method: 'POST', body: { alias, pin } });
            save({ alias: r.alias, token: r.token });
            return true;
        } catch (e) { setError(message(e)); return false; }
        finally { setBusy(false); }
    }, []);

    const logout = useCallback(() => {
        const s = readSession();
        if (s) void call('/sessions/logout', { method: 'POST', token: s.token, body: {} }).catch(() => { /* igual se cierra acá */ });
        save(null);
        setGames([]);
        setIsDev(false);
    }, []);

    return {
        alias: session?.alias ?? null,
        token: session?.token ?? null,
        games,
        isDev,
        error,
        busy,
        createAccount: (alias: string, pin: string) => enter('create', alias, pin),
        login: (alias: string, pin: string) => enter('login', alias, pin),
        logout,
        refreshGames,
        clearError: () => setError(null),
    };
};

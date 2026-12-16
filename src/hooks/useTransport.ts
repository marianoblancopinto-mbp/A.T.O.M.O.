/**
 * Elige el transporte según el tipo de partida:
 *  - en vivo        → Colyseus (WebSockets, todos conectados a la vez).
 *  - correspondencia → HTTP + base de datos (cada uno juega cuando puede).
 * La UI sólo ve esta interfaz común.
 */

import { useCallback, useState } from 'react';
import type { GameSettings } from '@atomo/shared';
import { useColyseus } from './useColyseus';
import { useAsyncGame, isAsyncGameId } from './useAsyncGame';

export type GamePace = 'live' | 'async';

export const useTransport = () => {
    const live = useColyseus();
    const corr = useAsyncGame();
    const [chosen, setChosen] = useState<GamePace>('live');

    const active = corr.gameId ? corr : live.gameId ? live : chosen === 'async' ? corr : live;
    const pace: GamePace = active === corr ? 'async' : 'live';

    const createGame = useCallback(async (name: string, mode: GamePace = 'live', settings?: Partial<GameSettings>, session: string | null = null, bots = 0) => {
        // Contra IAs la partida corre en el servidor de correspondencia.
        if (bots > 0) mode = 'async';
        setChosen(mode);
        return mode === 'async' ? corr.createGame(session, settings, bots) : live.createGame(name);
    }, [corr, live]);

    const joinGame = useCallback(async (code: string, name: string, session: string | null = null) => {
        const mode: GamePace = isAsyncGameId(code) ? 'async' : 'live';
        setChosen(mode);
        return mode === 'async' ? corr.joinGame(code, session) : live.joinGame(code, name);
    }, [corr, live]);

    const { setOnStateReceived: setLive } = live;
    const { setOnStateReceived: setCorr } = corr;
    const setOnStateReceived = useCallback((cb: (state: unknown) => void) => { setLive(cb); setCorr(cb); }, [setLive, setCorr]);

    return {
        pace,
        gameId: active.gameId,
        playerId: active.playerId,
        isHost: active.isHost,
        connectionStatus: active.connectionStatus,
        error: active.error,
        clearError: active.clearError,
        lobbyPlayers: active.lobbyPlayers,
        gameSettings: active.gameSettings,
        createGame,
        joinGame,
        startGame: active.startGame,
        /** Correspondencia: el anfitrión cancela la partida desde la sala (en juego se usa END_GAME). */
        cancelGame: pace === 'async' ? corr.endGame : null,
        updateSettings: active.updateSettings,
        sendCommand: active.sendCommand,
        leaveGame: active.leaveGame,
        personalLink: pace === 'async' ? corr.personalLink : () => null,
        setOnStateReceived,
    };
};

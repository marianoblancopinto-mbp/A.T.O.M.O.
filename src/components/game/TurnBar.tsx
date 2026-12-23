import React from 'react';
import { useGameContext } from '../../context/GameContext';
import { useCountdown } from '../../hooks/useCountdown';
import { Button } from '../../ui/components';

/**
 * Celular: franja de arriba con el menú, de quién es el turno, el plazo y
 * "Terminar turno". En la compu no se ve (todo eso está en la barra lateral).
 */
export const TurnBar: React.FC<{ onOpenMenu: () => void; onEndTurn: () => void; showTurn: boolean }> = ({ onOpenMenu, onEndTurn, showTurn }) => {
    const { state, multiplayer } = useGameContext();
    const remaining = useCountdown(state.deadline?.at);
    const current = state.players[state.currentPlayerIndex];
    const closing = state.roundPhase === 'RESOLUTION';
    const over = !!state.winner || state.gameOver;
    const isMyTurn = !closing && !over && !!current && !!multiplayer.playerId && String(current.id) === String(multiplayer.playerId);
    const me = state.players.find(p => String(p.id) === String(multiplayer.playerId));
    const iMustDefend = closing && (state.pendingDefenses ?? []).some(b => String(b.defender.id) === String(multiplayer.playerId));

    return (
        <div className="turn-bar" role="region" aria-label="Turno">
            <Button size="sm" onClick={onOpenMenu}>Menú</Button>
            {me && <MyColor color={me.color} />}
            {showTurn && closing && (
                <span className="turn-bar__who"><strong>{iMustDefend ? 'Falta tu defensa' : 'Esperando defensas'}</strong></span>
            )}
            {showTurn && !closing && current && (
                <span className="turn-bar__who">
                    <span>{isMyTurn ? <strong>Tu turno</strong> : <>Turno de <strong style={{ color: current.color }}>{current.name}</strong></>}</span>
                    {multiplayer.pace === 'async' && remaining && <span className="ui-muted">{remaining}</span>}
                </span>
            )}
            {showTurn && isMyTurn && <Button size="sm" variant="primary" onClick={onEndTurn}>Terminar turno</Button>}
        </div>
    );
};

/**
 * Marca de color propio: cada jugador ve en su pantalla qué color es, sin
 * palabras: una ficha de su color, con anillo y silueta de jugador.
 */
export const MyColor: React.FC<{ color: string; name?: string }> = ({ color, name }) => (
    <span className="my-color" title="Tu color" aria-label="Tu color">
        <span className="my-color__token" style={{ background: color, boxShadow: `0 0 0 2px ${color}, 0 0 10px ${color}` }} aria-hidden="true">
            <svg viewBox="0 0 16 16" width="12" height="12"><circle cx="8" cy="5" r="3" /><path d="M2 15c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5z" /></svg>
        </span>
        {name && <strong style={{ color }}>{name}</strong>}
    </span>
);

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
    const isMyTurn = !!current && !!multiplayer.playerId && String(current.id) === String(multiplayer.playerId);
    const me = state.players.find(p => String(p.id) === String(multiplayer.playerId));

    return (
        <div className="turn-bar" role="region" aria-label="Turno">
            <Button size="sm" onClick={onOpenMenu}>Menú</Button>
            {me && <MyColor color={me.color} />}
            {showTurn && current && (
                <span className="turn-bar__who">
                    <span>{isMyTurn ? <strong>Tu turno</strong> : <>Turno de <strong style={{ color: current.color }}>{current.name}</strong></>}</span>
                    {multiplayer.pace === 'async' && remaining && <span className="ui-muted">{remaining}</span>}
                </span>
            )}
            {showTurn && isMyTurn && <Button size="sm" variant="primary" onClick={onEndTurn}>Terminar turno</Button>}
        </div>
    );
};

/** Marca de color propio: cada jugador ve en su pantalla qué color es. */
export const MyColor: React.FC<{ color: string; name?: string }> = ({ color, name }) => (
    <span className="my-color" title="Tu color">
        <span className="my-color__swatch" style={{ background: color }} aria-hidden="true" />
        <span>Vos{name && <> · <strong style={{ color }}>{name}</strong></>}</span>
    </span>
);

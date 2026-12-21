import React, { useEffect, useRef, useState } from 'react';
import { useGameContext } from '../../context/GameContext';
import { Announcement, Button } from '../../ui/components';

/**
 * Cola ÚNICA de anuncios a pantalla completa. Se muestra uno a la vez, por
 * prioridad:
 *
 *   1. Partida finalizada por el anfitrión
 *   2. Fin de partida (ganador y su decisión)
 *   3. Alerta nuclear (un rival inició su despliegue)
 *   4. Destrucción Mutua Asegurada
 *   5. Año nuevo
 *   6. Tu turno
 *
 * Los avisos menores (conquistas, misiones, rechazos) van al ToastHost y no
 * bloquean. Mientras dura el preturno de producción no se anuncian año ni turno:
 * quedan en cola y aparecen cuando arranca la ronda de acciones.
 */

interface Props {
    spectator?: boolean;
    /** Hay un informe de batalla abierto: el fin de partida espera a que se archive. */
    reportOpen?: boolean;
    onEndgameChoice: (choice: 'victory' | 'destruction') => void;
    endgameAnimationDone: boolean;
}

export const Announcements: React.FC<Props> = ({ spectator, reportOpen, onEndgameChoice, endgameAnimationDone }) => {
    const { state, multiplayer, dismissNotification, dismissedNotificationIds } = useGameContext();
    const { players, currentPlayerIndex, gameDate, roundPhase, winner, endgameChoice, gameOver, battleState } = state;
    const myId = multiplayer.playerId;

    // --- Año nuevo y turno: se detectan por cambios y quedan en cola.
    const [pendingYear, setPendingYear] = useState<number | null>(null);
    const [pendingTurn, setPendingTurn] = useState(false);
    const [outSeen, setOutSeen] = useState(false);
    const prevYear = useRef(gameDate.getUTCFullYear());
    const prevTurn = useRef<number | null>(null);

    useEffect(() => {
        const year = gameDate.getUTCFullYear();
        if (year > prevYear.current) setPendingYear(year);
        prevYear.current = year;
    }, [gameDate]);

    useEffect(() => {
        const isMine = !!myId && String(players[currentPlayerIndex]?.id) === String(myId);
        if (prevTurn.current !== currentPlayerIndex && isMine) setPendingTurn(true);
        if (!isMine) setPendingTurn(false);
        prevTurn.current = currentPlayerIndex;
    }, [currentPlayerIndex, players, myId]);

    // --- Alerta nuclear: rivales con despliegue activo que todavía no reconocí.
    const [ackThreats, setAckThreats] = useState<string>('');
    const threats = players.filter(p => p.nuclearDeploymentActive && String(p.id) !== String(myId));
    const threatKey = threats.map(p => p.id).join(',');
    useEffect(() => { if (!threatKey) setAckThreats(''); }, [threatKey]);

    const mad = state.notification?.title === 'DETENCIÓN MUTUA' && !dismissedNotificationIds.has(state.notification.id) ? state.notification : null;

    if (spectator) return null;

    // 1. Partida finalizada por el anfitrión
    if (gameOver && !winner) {
        return (
            <Announcement critical tone="danger" kicker="Fin de transmisión" title="Partida finalizada"
                actions={<Button variant="primary" tone="danger" onClick={() => { multiplayer.leaveGame(); window.location.reload(); }}>Volver al menú</Button>}>
                El anfitrión dio por terminada la operación.
            </Announcement>
        );
    }

    // 2. Fin de partida: una sola pantalla, después del último informe.
    if (winner) {
        if (reportOpen) return null;
        const iWon = String(winner.id) === String(myId);
        const why = state.victoryType === 'last_standing' ? 'Último comandante en pie.' : 'Despliegue nuclear completado.';
        const title = iWon ? 'Victoria' : `Ganó ${winner.name}`;
        const toMenu = <Button variant="primary" onClick={() => { multiplayer.leaveGame(); window.location.reload(); }}>Volver al menú</Button>;
        if (endgameChoice && !endgameAnimationDone) return null; // se ve la animación del mapa
        // El ganador elige cómo termina el mapa; los demás pueden irse cuando quieran.
        const choosing = iWon && !endgameChoice;
        return (
            <Announcement critical tone={endgameChoice === 'destruction' ? 'nuclear' : 'default'} kicker="Fin de la partida" title={title}
                actions={choosing ? <>
                    <Button variant="primary" onClick={() => onEndgameChoice('victory')}>Terminar en paz</Button>
                    <Button variant="danger" onClick={() => onEndgameChoice('destruction')}>Arrasar el mapa</Button>
                </> : toMenu}>
                {why}
            </Announcement>
        );
    }

    // Eliminado: se avisa una vez y después puede seguir mirando la partida.
    const meOut = players.find(p => String(p.id) === String(myId))?.isEliminated;
    if (meOut && !outSeen) {
        return (
            <Announcement critical tone="danger" kicker="Fin de transmisión" title="Eliminado"
                actions={<>
                    <Button variant="primary" tone="danger" onClick={() => { multiplayer.leaveGame(); window.location.reload(); }}>Volver al menú</Button>
                    <Button variant="ghost" onClick={() => setOutSeen(true)}>Ver la partida</Button>
                </>} />
        );
    }

    // Durante una batalla no se interrumpe con anuncios.
    if (battleState) return null;

    // 3. Alerta nuclear
    if (threatKey && ackThreats !== threatKey) {
        const names = threats.map(p => p.name).join(', ');
        return (
            <Announcement tone="nuclear" kicker="Alerta roja" title="Despliegue nuclear enemigo" hint="> CLIC PARA ASUMIR LA ALERTA <"
                onDismiss={() => setAckThreats(threatKey)}>
                El comandante <strong>{names.toUpperCase()}</strong> inició su despliegue nuclear. Si sigue activo al cierre de la ronda, su victoria será irreversible.
                Tenemos hasta fin de año para iniciar nuestro propio despliegue o destruir su silo.
            </Announcement>
        );
    }

    // 4. Destrucción Mutua Asegurada
    if (mad) {
        return (
            <Announcement tone="nuclear" kicker="Destrucción mutua asegurada" title="Lanzamientos abortados" onDismiss={() => dismissNotification(mad.id)}>
                {mad.message} Los silos usados en el despliegue quedan en enfriamiento hasta la próxima ronda.
            </Announcement>
        );
    }

    if (roundPhase === 'PRODUCTION') return null;

    // 5. Año nuevo
    if (pendingYear !== null) {
        return (
            <Announcement kicker="Transmisión entrante" title={`Año ${pendingYear}`} onDismiss={() => setPendingYear(null)}>
                Reconfigurando el orden de operaciones global.
            </Announcement>
        );
    }

    // 6. Tu turno
    if (pendingTurn) {
        const me = players[currentPlayerIndex];
        return (
            <Announcement kicker="Turno de" title={`Comandante ${me?.name ?? ''}`} onDismiss={() => setPendingTurn(false)} />
        );
    }
    return null;
};

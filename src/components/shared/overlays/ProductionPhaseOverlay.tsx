import React from 'react';
import { useGameContext } from '../../../context/GameContext';
import { useGameActions } from '../../../hooks/useGameActions';
import { Modal, Section, Button } from '../../../ui/components';
import { useCountdown } from '../../../hooks/useCountdown';
import { MyColor } from '../../game/TurnBar';

/**
 * PRETURNO — fase de producción simultánea al inicio de la ronda. Tapa el
 * mapa (capa "screen"); el inventario se abre por encima para producir.
 * "Ver mapa" la minimiza a una franja (ProductionBar) para mirar el mapa y
 * tocar países; "Volver a producción" la abre de nuevo.
 */
function useReady() {
    const { state, multiplayer } = useGameContext();
    const localId = multiplayer.playerId;
    const ready = new Set(state.productionReadyIds.map(String));
    const active = state.players.filter(p => !p.isEliminated);
    const localReady = !!localId && ready.has(String(localId));
    return { ready, active, localReady, readyCount: active.filter(p => ready.has(String(p.id))).length };
}

/** Correspondencia: cuánto falta para que el preturno se cierre solo. */
function useProductionClock() {
    const { state, multiplayer } = useGameContext();
    const at = multiplayer.pace === 'async' && state.deadline?.kind === 'production' ? state.deadline.at : null;
    return useCountdown(at);
}

export const ProductionBar: React.FC<{ onOpenInventory: () => void; onShow: () => void; isSpectator?: boolean }> = ({ onOpenInventory, onShow, isSpectator = false }) => {
    const actions = useGameActions();
    const { active, localReady, readyCount } = useReady();
    const left = useProductionClock();
    return (
        <div className="production-bar" role="region" aria-label="Fase de producción">
            <span className="production-bar__text">
                <strong>Fase de producción</strong> · {readyCount}/{active.length} listos{left && <> · cierra en {left}</>}
            </span>
            {!isSpectator && <Button size="sm" onClick={onOpenInventory}>Producir suministros</Button>}
            {!isSpectator && <Button size="sm" variant={localReady ? 'secondary' : 'primary'} onClick={() => actions.setProductionReady(!localReady)}>{localReady ? 'Cancelar listo' : 'Estoy listo'}</Button>}
            <Button size="sm" variant="ghost" onClick={onShow}>Volver a producción</Button>
        </div>
    );
};

export const ProductionPhaseOverlay: React.FC<{ onOpenInventory: () => void; onHide?: () => void; onOpenMenu?: () => void; isSpectator?: boolean }> = ({ onOpenInventory, onHide, onOpenMenu, isSpectator = false }) => {
    const { state, multiplayer } = useGameContext();
    const actions = useGameActions();
    const localId = multiplayer.playerId;
    const ready = new Set(state.productionReadyIds.map(String));
    const active = state.players.filter(p => !p.isEliminated);
    const localReady = !!localId && ready.has(String(localId));
    const left = useProductionClock();
    // Forzar inicio cierra la producción de todos: pide un segundo toque.
    const [confirmForce, setConfirmForce] = React.useState(false);
    React.useEffect(() => {
        if (!confirmForce) return;
        const t = setTimeout(() => setConfirmForce(false), 4000);
        return () => clearTimeout(t);
    }, [confirmForce]);

    return (
        <Modal
            layer="screen"
            kicker={`Preturno · Año ${state.gameDate.getUTCFullYear()}`}
            title="Fase de producción"
            size="md"
            footer={isSpectator ? (onHide && <Button variant="ghost" onClick={onHide}>Ver mapa</Button>) : <>
                {onOpenMenu && <Button variant="ghost" className="game-menu-inline" onClick={onOpenMenu}>Menú</Button>}
                {onHide && <Button variant="ghost" onClick={onHide} title="Minimiza esta ventana para mirar el mapa completo y tocar países.">Ver mapa</Button>}
                {multiplayer.isHost && (
                    <Button variant={confirmForce ? 'primary' : 'ghost'} tone="warn"
                        onClick={() => { if (confirmForce) { setConfirmForce(false); actions.forceActionPhase(); } else setConfirmForce(true); }}>
                        {confirmForce ? '¿Cerrar para todos?' : 'Forzar inicio'}
                    </Button>
                )}
                <Button onClick={onOpenInventory}>Producir suministros</Button>
                <Button variant="primary" onClick={() => actions.setProductionReady(!localReady)}>{localReady ? 'Cancelar listo' : 'Estoy listo'}</Button>
            </>}
        >
            <p className="ui-text"><strong>Durante la ronda ya no se puede producir.</strong></p>
            {left && <p className="ui-text production-clock">Cierra en <strong>{left}</strong></p>}
            <Section title={`Comandantes listos · ${active.filter(p => ready.has(String(p.id))).length}/${active.length}`}>
                {active.map(p => {
                    const isReady = ready.has(String(p.id));
                    return (
                        <div key={p.id} className="ui-kv">
                            {String(p.id) === String(localId)
                                ? <MyColor color={p.color} name={p.name} />
                                : <span><span style={{ display: 'inline-block', width: 10, height: 10, background: p.color, marginRight: 8 }} />{p.name}</span>}
                            <span className={`ui-status ui-status--${isReady ? 'ok' : 'no'}`}>{isReady ? 'Listo' : 'Produciendo'}</span>
                        </div>
                    );
                })}
            </Section>
            {isSpectator && <p className="ui-muted">Modo observador: esperando a que los comandantes terminen de producir.</p>}
        </Modal>
    );
};

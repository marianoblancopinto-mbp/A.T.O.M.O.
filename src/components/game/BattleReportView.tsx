import React, { useState } from 'react';
import { regionTitle, type BattleReport } from '@atomo/shared';
import { useGameContext } from '../../context/GameContext';
import { clashWhy } from './clashWhy';
import { Modal, Section, Button } from '../../ui/components';

const seenKey = (gameId: string | null) => `atomo_seen_battles_${gameId ?? ''}`;
const loadSeen = (gameId: string | null): Set<string> => {
    try { return new Set(JSON.parse(localStorage.getItem(seenKey(gameId)) || '[]')); } catch { return new Set(); }
};

/**
 * El informe pendiente de este jugador (correspondencia) y cómo archivarlo.
 * Se usa una sola vez (en el mapa) para que los avisos y el fin de partida
 * esperen a que se cierre.
 */
export function useBattleReport(): { report: BattleReport | undefined; close: () => void } {
    const { state, multiplayer } = useGameContext();
    const [seen, setSeen] = useState<Set<string>>(() => loadSeen(multiplayer.gameId));
    const me = String(multiplayer.playerId);
    // Lo cerrado en cualquier dispositivo (servidor) o en éste (si el servidor todavía no respondió).
    const closedHere = (id: string) => seen.has(id) || !!state.seen?.[me]?.reports.includes(id);
    const report = state.battleReports.find(r =>
        !closedHere(r.id) && (String(r.attacker.id) === me || String(r.defender.id) === me));
    const close = () => {
        if (!report) return;
        const next = new Set(seen).add(report.id);
        setSeen(next);
        try { localStorage.setItem(seenKey(multiplayer.gameId), JSON.stringify([...next].slice(-50))); } catch { /* sin storage */ }
        multiplayer.sendCommand({ type: 'MARK_SEEN', reportIds: [report.id] }, true);
    };
    return { report, close };
}

/**
 * Informe de una batalla resuelta (correspondencia). Se muestra una vez a cada
 * participante, aunque se haya resuelto mientras no estaba conectado.
 */
export const BattleReportView: React.FC<{ report: BattleReport | undefined; close: () => void }> = ({ report, close }) => {
    const { multiplayer } = useGameContext();
    const me = String(multiplayer.playerId);
    if (!report) return null;
    const iWon = (report.winner === 'attacker') === (String(report.attacker.id) === me);
    const score = report.clashes.filter(c => c.winner === 'attacker').length;

    return (
        <Modal tone={iWon ? 'default' : 'danger'} kicker="Informe de batalla" size="lg" onClose={close}
            title={`${iWon ? 'Victoria' : 'Derrota'} en ${regionTitle(report.targetId)}`}
            footer={<Button variant="primary" onClick={close}>Archivar</Button>}>
            <p className="ui-text">
                {report.attacker.name} atacó {regionTitle(report.targetId)} desde {regionTitle(report.sourceId)}.{' '}
                {report.winner === 'attacker' ? `La conquistó (${score}-${3 - score}).` : `${report.defender.name} la defendió (${3 - score}-${score}).`}
                {report.autoDefense && ' La defensa la organizó el mando local.'}
            </p>
            {report.clashes.map((c, i) => {
                const why = clashWhy(c);
                return (
                    <Section key={i} title={`Ronda ${i + 1} · gana ${c.winner === 'attacker' ? report.attacker.name : report.defender.name} (${c.attackerScore} a ${c.defenderScore})`}>
                        <div className="ui-kv"><span>{report.attacker.name}</span><span>{why.attack}</span></div>
                        <div className="ui-kv"><span>{report.defender.name}</span><span>{why.defense}</span></div>
                    </Section>
                );
            })}
        </Modal>
    );
};

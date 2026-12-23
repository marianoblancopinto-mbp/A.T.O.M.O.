import React, { useState } from 'react';
import {
    TECHNOLOGY_DATA, RAW_MATERIAL_DATA, TECHNOLOGY_REQUIREMENTS, TECHNOLOGY_PRODUCES, regionTitle,
    type SupplyType, type TechnologyType, type RawMaterialType,
} from '@atomo/shared';
import { useGameContext } from '../context/GameContext';
import { useGameActions } from '../hooks/useGameActions';
import { useMyPlayer } from '../hooks/useMyPlayer';
import { useIsPhone } from '../hooks/useIsPhone';
import { Modal, Section, Option, Empty, Button } from '../ui/components';

interface InventoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    /** País contra el que se chequea la ruta de las materias primas (frente de batalla). */
    battleTargetId?: string | null;
    filterTargetCountry?: string | null;
}

const SUPPLY_NAME: Record<SupplyType, string> = { food: 'Alimentos', manufacture: 'Manufactura', energy: 'Energía' };
const SUPPLY_ORDER: SupplyType[] = ['food', 'manufacture', 'energy'];
const GROUP_NAME: Record<SupplyType, string> = { food: 'Alimentos', manufacture: 'Manufacturas', energy: 'Energía' };
/** Para qué tipo de suministro sirve cada materia prima (la tecnología que la usa). */
const RAW_SUPPLY = Object.fromEntries(
    (Object.keys(TECHNOLOGY_REQUIREMENTS) as TechnologyType[]).map(t => [TECHNOLOGY_REQUIREMENTS[t], TECHNOLOGY_PRODUCES[t]]),
) as Record<RawMaterialType, SupplyType>;

/** Agrupa cartas por tipo de suministro y, dentro de cada grupo, por nombre. */
function bySupply<T>(cards: T[], supplyOf: (c: T) => SupplyType | undefined, nameOf: (c: T) => string) {
    return SUPPLY_ORDER.map(s => ({
        supply: s,
        cards: cards.filter(c => supplyOf(c) === s).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'es')),
    })).filter(g => g.cards.length > 0);
}

type Tab = 'supplies' | 'tech' | 'raw';
const TABS: [Tab, string][] = [['supplies', 'Suministros'], ['tech', 'Tecnologías'], ['raw', 'Materias']];

const GroupTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="ui-kicker" style={{ margin: '10px 0 6px' }}>{children}</div>
);

/**
 * Inventario: suministros, tecnologías y materias primas del jugador. En el
 * preturno permite producir (tecnología + materia prima compatible).
 */
export const InventoryModal: React.FC<InventoryModalProps> = ({ isOpen, onClose, battleTargetId, filterTargetCountry }) => {
    const { state } = useGameContext();
    const actions = useGameActions();
    const { myPlayer, resources, checkRoute } = useMyPlayer();
    const [tech, setTech] = useState<string | null>(null);
    const [raw, setRaw] = useState<string | null>(null);
    const phone = useIsPhone();
    const [tab, setTab] = useState<Tab>(state.roundPhase === 'PRODUCTION' ? 'tech' : 'supplies');

    if (!isOpen || !myPlayer) return null;
    const producing = state.roundPhase === 'PRODUCTION';
    const routeTarget = battleTargetId || filterTargetCountry;
    const techCard = resources.technologies.find(t => t.id === tech);
    const neededRaw = techCard ? TECHNOLOGY_REQUIREMENTS[techCard.type as TechnologyType] : null;
    const totalSupplies = (['food', 'manufacture', 'energy'] as SupplyType[]).reduce((n, t) => n + myPlayer.supplies[t].length, 0);

    const produce = () => {
        if (!tech || !raw) return;
        actions.produceSupply(tech, raw);
        setTech(null);
        setRaw(null);
    };

    const suppliesSec = (
            <Section title={`Suministros · ${totalSupplies}`}>
                {totalSupplies === 0 ? <Empty>No tenés suministros.</Empty> : (
                    SUPPLY_ORDER.filter(t => myPlayer.supplies[t].length > 0).map(t => (
                        <div key={t}>
                            <GroupTitle>{GROUP_NAME[t]} · {myPlayer.supplies[t].length}</GroupTitle>
                            <div className="ui-grid">
                                {myPlayer.supplies[t].map(s => (
                                    <Option key={s.id} label={SUPPLY_NAME[t]} meta={`Origen: ${regionTitle(s.originCountry)}`} />
                                ))}
                            </div>
                        </div>
                    ))
                )}
            </Section>
    );
    const techSec = (
                <Section title={`Tecnologías · ${resources.technologies.length}`}>
                    {resources.technologies.length === 0 ? <Empty>Sin tecnologías.</Empty> : (
                        bySupply(resources.technologies, c => TECHNOLOGY_PRODUCES[c.type as TechnologyType], c => TECHNOLOGY_DATA[c.type as TechnologyType]?.name ?? c.type).map(g => (
                        <div key={g.supply}>
                        <GroupTitle>{GROUP_NAME[g.supply]} · {g.cards.length}</GroupTitle>
                        <div className="ui-grid">
                            {g.cards.map(c => {
                                const type = c.type as TechnologyType;
                                const needs = TECHNOLOGY_REQUIREMENTS[type];
                                const hasRaw = resources.rawMaterials.some(r => r.type === needs && !r.usedThisTurn);
                                return (
                                    <Option key={c.id}
                                        label={TECHNOLOGY_DATA[type]?.name ?? c.type}
                                        meta={c.usedThisTurn ? 'Consumida esta ronda'
                                            : hasRaw ? `${regionTitle(c.country)} · usa ${RAW_MATERIAL_DATA[needs].name}`
                                            : `${regionTitle(c.country)} · te falta ${RAW_MATERIAL_DATA[needs].name}`}
                                        selected={tech === c.id}
                                        disabled={!producing || c.usedThisTurn || !hasRaw}
                                        onSelect={() => { const pick = tech === c.id ? null : c.id; setTech(pick); setRaw(null); if (pick && phone) setTab('raw'); }} />
                                );
                            })}
                        </div>
                        </div>
                        ))
                    )}
                </Section>
    );
    const rawSec = (
                <Section title={`Materias primas · ${resources.rawMaterials.length}`}>
                    {resources.rawMaterials.length === 0 ? <Empty>Sin materias primas.</Empty> : (
                        bySupply(resources.rawMaterials, c => RAW_SUPPLY[c.type as RawMaterialType], c => RAW_MATERIAL_DATA[c.type as RawMaterialType]?.name ?? c.type).map(g => (
                        <div key={g.supply}>
                        <GroupTitle>Para {GROUP_NAME[g.supply].toLowerCase()} · {g.cards.length}</GroupTitle>
                        <div className="ui-grid">
                            {(neededRaw ? [...g.cards].sort((a, b) => Number(a.type !== neededRaw) - Number(b.type !== neededRaw)) : g.cards).map(c => {
                                const type = c.type as RawMaterialType;
                                const noRoute = !!routeTarget && !checkRoute(c.country, routeTarget);
                                const incompatible = !!neededRaw && neededRaw !== type;
                                return (
                                    <Option key={c.id}
                                        label={RAW_MATERIAL_DATA[type]?.name ?? c.type}
                                        meta={c.usedThisTurn ? 'Consumida esta ronda' : noRoute ? `${regionTitle(c.country)} · sin ruta al frente` : regionTitle(c.country)}
                                        selected={raw === c.id}
                                        disabled={!producing || !tech || c.usedThisTurn || incompatible}
                                        onSelect={() => setRaw(raw === c.id ? null : c.id)} />
                                );
                            })}
                        </div>
                        </div>
                        ))
                    )}
                </Section>
    );

    return (
        <Modal
            kicker={`Comandante ${myPlayer.name}`}
            title="Inventario"
            size="xl"
            onClose={onClose}
            footer={producing ? <>
                <span className="ui-muted" style={{ flex: '2 1 260px', alignSelf: 'center' }}>
                    {!tech ? 'Elegí una tecnología y una materia prima compatible.'
                        : !raw ? `${TECHNOLOGY_DATA[techCard!.type as TechnologyType].name} requiere ${RAW_MATERIAL_DATA[neededRaw!].name}.`
                        : `Produce 1 suministro de ${SUPPLY_NAME[TECHNOLOGY_PRODUCES[techCard!.type as TechnologyType]]}.`}
                </span>
                <Button variant="primary" disabled={!tech || !raw} onClick={produce}>Producir</Button>
            </> : <span className="ui-muted">Los suministros sólo se producen en el preturno, al inicio de cada ronda.</span>}
        >
            {phone ? <>
                <div className="ui-tabs" role="tablist">
                    {TABS.map(([k, label]) => (
                        <Button key={k} size="sm" role="tab" aria-selected={tab === k} variant={tab === k ? 'primary' : 'secondary'} onClick={() => setTab(k)}>{label}</Button>
                    ))}
                </div>
                {tab === 'supplies' ? suppliesSec : tab === 'tech' ? techSec : rawSec}
            </> : <>
                {suppliesSec}
                <div className="ui-split" style={{ gridTemplateColumns: '1fr 1fr' }}>
                    {techSec}
                    {rawSec}
                </div>
            </>}
        </Modal>
    );
};

/**
 * Flujo de ronda: preturno de producción, fin de turno (con cambio de año,
 * condición de victoria, timers de silos) y acciones del anfitrión.
 */

import type { GameState } from '../game/state';
import type { SupplyItem, TechnologyType, RawMaterialType } from '../productionTypes';
import { TECHNOLOGY_REQUIREMENTS, TECHNOLOGY_PRODUCES } from '../productionTypes';
import { shuffled, makeId, type Random } from './rng';
import { processTreatiesForNewYear } from './treaties';
import {
    fail, ok, sameId, getPlayer, currentPlayer, findAvailableCard, consumeCards, notify,
    playerRef, updatePlayer, type EngineContext, type EngineResult,
} from './helpers';

// ============================================================================
// Preturno de producción
// ============================================================================

export function produceSupply(state: GameState, actorId: unknown, techId: unknown, rawId: unknown, ctx: EngineContext): EngineResult {
    if (state.roundPhase !== 'PRODUCTION') return fail('Sólo se pueden producir suministros durante la fase de producción (preturno).');
    const player = getPlayer(state, actorId);
    if (!player || player.isEliminated) return fail('Jugador inválido.');
    if (typeof techId !== 'string' || typeof rawId !== 'string') return fail('Cartas inválidas.');

    const tech = findAvailableCard(state, actorId, techId, 'technology');
    const raw = findAvailableCard(state, actorId, rawId, 'rawMaterial');
    if (!tech || !raw) return fail('Esa carta no está a tu disposición.');
    if (tech.usedThisTurn || raw.usedThisTurn) return fail('Esa carta ya fue consumida esta ronda.');
    const required = TECHNOLOGY_REQUIREMENTS[tech.type as TechnologyType];
    if (required !== (raw.type as RawMaterialType)) return fail('La tecnología no es compatible con esa materia prima.');

    const supply: SupplyItem = { id: makeId('supply', ctx.random), type: TECHNOLOGY_PRODUCES[tech.type as TechnologyType], originCountry: raw.country };
    let next = consumeCards(state, actorId, [techId, rawId]);
    next = updatePlayer(next, actorId, p => ({ ...p, supplies: { ...p.supplies, [supply.type]: [...p.supplies[supply.type], supply] } }));
    return ok(next);
}

export function setProductionReady(state: GameState, actorId: unknown, ready: unknown): EngineResult {
    if (state.roundPhase !== 'PRODUCTION') return fail('No estamos en la fase de producción.');
    const player = getPlayer(state, actorId);
    if (!player || player.isEliminated) return fail('Jugador inválido.');
    const ids = new Set(state.productionReadyIds.map(String));
    if (ready) ids.add(String(player.id)); else ids.delete(String(player.id));
    const active = state.players.filter(p => !p.isEliminated).map(p => String(p.id));
    if (active.length > 0 && active.every(id => ids.has(id))) {
        return ok({ ...state, roundPhase: 'ACTION', productionReadyIds: [] });
    }
    return ok({ ...state, productionReadyIds: [...ids] });
}

// ============================================================================
// Fin de turno
// ============================================================================

function unlockCards(state: GameState): GameState {
    const unlock = <T extends { usedThisTurn?: boolean }>(cards: T[]) => cards.map(c => ({ ...c, usedThisTurn: false }));
    return {
        ...state,
        productionDeck: state.productionDeck
            ? { technologies: unlock(state.productionDeck.technologies), rawMaterials: unlock(state.productionDeck.rawMaterials) }
            : null,
        players: state.players.map(p => ({ ...p, inventory: { technologies: unlock(p.inventory.technologies), rawMaterials: unlock(p.inventory.rawMaterials) } })),
    };
}

export function endTurn(state: GameState, actorId: unknown, ctx: EngineContext): EngineResult {
    if (state.winner || state.gameOver) return fail('La partida terminó.');
    if (state.roundPhase === 'RESOLUTION') return fail('La ronda terminó: faltan defensas.');
    if (state.roundPhase !== 'ACTION') return fail('Todavía es el preturno de producción.');
    if (state.battleState) return fail('Hay una batalla en curso.');
    const me = currentPlayer(state);
    if (!me || !sameId(me.id, actorId)) return fail('No es tu turno.');
    return ok(advanceTurn(state, ctx.random));
}

/**
 * Pasa al siguiente jugador. Al terminar el último turno de la ronda, si quedan
 * ofensivas esperando defensa, la ronda queda en RESOLUTION hasta que se
 * resuelvan todas (la producción depende de qué países se conquistaron); si
 * no, cierra la ronda en el acto.
 */
export function advanceTurn(state: GameState, random: Random): GameState {
    const { turnOrder, players } = state;
    let next: GameState = { ...state, usedAttackSources: [] };

    const monthsMax = Math.floor(12 / (players.length || 1));
    const date = new Date(state.gameDate);
    date.setUTCMonth(date.getUTCMonth() + Math.floor(random() * (monthsMax + 1)));
    next.gameDate = date;

    // Siguiente jugador no eliminado dentro de la ronda.
    let idx = state.turnOrderIndex + 1;
    while (idx < turnOrder.length && players[turnOrder[idx]]?.isEliminated) idx++;
    if (idx >= turnOrder.length) {
        next = { ...next, roundPhase: 'RESOLUTION' };
        return roundResolved(next) ? closeRound(next, random) : next;
    }
    return startTurn({ ...next, turnOrderIndex: idx, currentPlayerIndex: turnOrder[idx] }, random);
}

/** ¿La ronda terminada ya no espera ninguna batalla? */
function roundResolved(state: GameState): boolean {
    return state.roundPhase === 'RESOLUTION' && !state.battleState && (state.pendingDefenses ?? []).length === 0;
}

/**
 * Si la ronda terminó y ya no queda ninguna ofensiva por defender, la cierra
 * (victoria nuclear, año nuevo y producción). Se llama después de cada comando
 * y de cada plazo vencido.
 */
export function finishRoundIfResolved(state: GameState, random: Random): GameState {
    if (state.winner || state.gameOver || !roundResolved(state)) return state;
    return closeRound(state, random);
}

/** Cierre de ronda: resuelve la victoria nuclear y abre el año nuevo. */
function closeRound(state: GameState, random: Random): GameState {
    let next: GameState = { ...state, usedAttackSources: [] };
    const deploying = next.players.filter(p => p.nuclearDeploymentActive && !p.isEliminated);
    if (deploying.length === 1) {
        const w = deploying[0];
        next = { ...next, winner: playerRef(w), victoryType: 'nuclear' };
        return notify(next, {
            type: 'GAME_OVER',
            title: '¡DOMINIO TOTAL!',
            message: `${w.name} ha completado el despliegue nuclear. La guerra ha terminado.`,
            color: w.color,
            playerName: w.name,
        });
    }
    if (deploying.length > 1) {
        next = notify(next, {
            type: 'NEUTRALIZED',
            title: 'DETENCIÓN MUTUA',
            message: `${deploying.map(p => p.name).join(' y ')} desplegaron su arsenal al mismo tiempo: ningún lanzamiento es posible.`,
            color: '#ffaa00',
        });
        // Sólo los silos USADOS en el despliegue entran en enfriamiento por 1 ronda.
        next.players = next.players.map(p => {
            if (!p.nuclearDeploymentActive) return p;
            const siloStatus = { ...p.siloStatus };
            (p.usedNuclearSilos ?? []).forEach(sid => { if (siloStatus[sid]) siloStatus[sid] = { status: 'cooldown', turnsRemaining: 1 }; });
            return { ...p, nuclearDeploymentActive: false, siloStatus };
        });
    }

    // Año nuevo: orden aleatorio, preturno de producción y desbloqueo de cartas.
    const activeIdx = next.players.map((p, i) => ({ p, i })).filter(x => !x.p.isEliminated).map(x => x.i);
    const order = shuffled(activeIdx, random);
    next = {
        ...next,
        gameDate: new Date(Date.UTC(state.gameDate.getUTCFullYear() + 1, 0, 1)),
        turnOrder: order,
        turnOrderIndex: 0,
        currentPlayerIndex: order[0] ?? 0,
        roundPhase: 'PRODUCTION',
        productionReadyIds: [],
    };
    next = unlockCards(next);
    next = processTreatiesForNewYear(next, random);
    return startTurn(next, random);
}

/**
 * Elimina a quien se quedó sin países: deja de jugar, sus ofensivas pendientes
 * se anulan, sus tratados terminan y nadie lo espera (ni el turno ni la
 * producción). Si queda un solo comandante, gana.
 */
export function eliminateDefeated(state: GameState, random: Random): GameState {
    if (!state.gameStarted || state.winner || state.gameOver) return state;
    const owned = new Set(Object.values(state.owners).filter(v => v != null).map(String));
    const out = state.players.filter(p => !p.isEliminated && !owned.has(String(p.id)));
    let next = state;
    if (out.length) {
        const gone = (id: unknown) => out.some(p => sameId(p.id, id));
        const dropped = (next.pendingDefenses ?? []).filter(b => gone(b.attacker.id) || gone(b.defender.id));
        next = {
            ...next,
            players: next.players.map(p => (gone(p.id) ? { ...p, isEliminated: true, nuclearDeploymentActive: false } : p)),
            pendingDefenses: (next.pendingDefenses ?? []).filter(b => !dropped.includes(b)),
            notifications: next.notifications.filter(n => !(n.whileBattle && n.battleId && dropped.some(b => b.id === n.battleId))),
            productionReadyIds: next.productionReadyIds.filter(id => !gone(id)),
            treaties: next.treaties.map(t => {
                if (!gone(t.creatorId) && !gone(t.targetPlayerId)) return t;
                if (t.status === 'PENDING_APPROVAL' || t.status === 'PENDING_START') return { ...t, status: 'CANCELLED' as const };
                if (t.status === 'ACTIVE') return { ...t, status: 'EXPIRED' as const };
                return t;
            }),
        };
        for (const p of out) {
            next = notify(next, {
                type: 'NEUTRALIZED',
                title: 'COMANDANTE ELIMINADO',
                message: `${p.name} perdió su último país y quedó fuera de la partida.`,
                color: p.color,
                playerName: p.name,
            });
        }
    }

    const active = next.players.filter(p => !p.isEliminated);
    if (next.players.length > 1 && active.length === 1) {
        const w = active[0];
        return notify({ ...next, winner: playerRef(w), victoryType: 'last_standing', pendingDefenses: [] }, {
            type: 'GAME_OVER',
            title: 'VICTORIA TOTAL',
            message: `${w.name} es el último comandante en pie.`,
            color: w.color,
            playerName: w.name,
        });
    }
    if (!out.length) return next;

    // Nadie espera al eliminado.
    if (next.roundPhase === 'PRODUCTION') {
        const ids = active.map(p => String(p.id));
        if (ids.length && ids.every(id => next.productionReadyIds.map(String).includes(id))) next = { ...next, roundPhase: 'ACTION', productionReadyIds: [] };
    }
    const cur = currentPlayer(next);
    if (cur?.isEliminated && !next.battleState) {
        if (next.roundPhase === 'ACTION') return advanceTurn(next, random);
        if (next.roundPhase === 'PRODUCTION') {
            let idx = next.turnOrderIndex;
            while (idx < next.turnOrder.length && next.players[next.turnOrder[idx]]?.isEliminated) idx++;
            if (idx < next.turnOrder.length) next = startTurn({ ...next, turnOrderIndex: idx, currentPlayerIndex: next.turnOrder[idx] }, random);
        }
    }
    return next;
}

/** Eliminaciones y cierre de ronda, hasta que el estado no cambie (una cosa puede llevar a la otra). */
export function settleRound(state: GameState, random: Random): GameState {
    let s = state;
    for (let i = 0; i < 4; i++) {
        const next = finishRoundIfResolved(eliminateDefeated(s, random), random);
        if (next === s) break;
        s = next;
    }
    return s;
}

/** Timers del jugador entrante: silos y energía geotérmica. */
function startTurn(state: GameState, random: Random): GameState {
    const nextPlayerIdx = state.currentPlayerIndex;
    return {
        ...state,
        players: state.players.map((p, i) => {
            if (i !== nextPlayerIdx) return p;
            const siloStatus: typeof p.siloStatus = {};
            for (const [sid, st] of Object.entries(p.siloStatus)) {
                const turnsRemaining = Math.max(0, st.turnsRemaining - 1);
                siloStatus[sid] = st.turnsRemaining > 0
                    ? { status: turnsRemaining === 0 ? 'active' : st.status, turnsRemaining }
                    : st;
            }
            const geo: SupplyItem[] = p.specialCards
                .filter(c => c.type === 'PLANTA_GEOTERMICA')
                .map(c => ({ id: makeId('geo-energy', random), type: 'energy', originCountry: c.originCountry }));
            return {
                ...p,
                siloStatus,
                mineralUsedThisTurn: false,
                usedNuclearSilos: [],
                supplies: { ...p.supplies, energy: [...p.supplies.energy, ...geo] },
            };
        }),
    };
}

// ============================================================================
// Anfitrión
// ============================================================================

const isHost = (state: GameState, actorId: unknown) => sameId(state.hostId, actorId);

export function forceActionPhase(state: GameState, actorId: unknown): EngineResult {
    if (!isHost(state, actorId)) return fail('Sólo el anfitrión puede forzar el inicio de la ronda.');
    if (state.roundPhase !== 'PRODUCTION') return fail('La ronda ya empezó.');
    // Cierra la producción de todos: queda avisado quién lo hizo.
    const host = getPlayer(state, actorId);
    return ok(notify({ ...state, roundPhase: 'ACTION', productionReadyIds: [] }, {
        type: 'NEUTRALIZED',
        title: 'PRETURNO CERRADO',
        message: `${host?.name ?? 'El anfitrión'} forzó el inicio de la ronda.`,
        color: '#ffcc00',
    }));
}

/**
 * TEMPORAL (2026-12-17, pedido de Mariano): reabre la producción del primer año
 * en una partida donde se cerró antes de tiempo. Sólo el anfitrión, sólo en
 * 2100 y sin batallas en curso. Se saca cuando Mariano haya producido.
 */
export function reopenProduction(state: GameState, actorId: unknown): EngineResult {
    if (!isHost(state, actorId)) return fail('Sólo el anfitrión puede reabrir la producción.');
    if (state.roundPhase !== 'ACTION') return fail('La producción ya está abierta.');
    if (state.gameDate.getUTCFullYear() !== 2100) return fail('Sólo se puede reabrir en el primer año.');
    if (state.battleState || (state.pendingDefenses ?? []).length) return fail('Hay una batalla en curso.');
    const host = getPlayer(state, actorId);
    return ok(notify({ ...state, roundPhase: 'PRODUCTION', productionReadyIds: [] }, {
        type: 'NEUTRALIZED',
        title: 'PRODUCCIÓN REABIERTA',
        message: `${host?.name ?? 'El anfitrión'} reabrió la producción.`,
        color: '#ffcc00',
    }));
}

export function endGame(state: GameState, actorId: unknown): EngineResult {
    if (!isHost(state, actorId)) return fail('Sólo el anfitrión puede finalizar la partida.');
    return ok({ ...state, gameOver: true });
}

export function setEndgameChoice(state: GameState, actorId: unknown, choice: unknown): EngineResult {
    if (!state.winner || !sameId(state.winner.id, actorId)) return fail('Sólo el ganador elige el desenlace.');
    if (choice !== 'victory' && choice !== 'destruction') return fail('Opción inválida.');
    if (state.endgameChoice) return fail('El desenlace ya fue elegido.');
    return ok({ ...state, endgameChoice: choice });
}

export function kickPlayer(state: GameState, actorId: unknown, targetId: unknown, random: Random): EngineResult {
    if (!isHost(state, actorId)) return fail('Sólo el anfitrión puede expulsar jugadores.');
    const kicked = getPlayer(state, targetId);
    if (!kicked || kicked.isEliminated) return fail('Jugador inválido.');
    if (sameId(kicked.id, actorId)) return fail('No podés expulsarte a vos mismo.');

    const overrides: Record<string, string | number | null> = {};
    let battleState = state.battleState;
    if (battleState) {
        if (sameId(battleState.defender.id, kicked.id)) {
            overrides[battleState.targetRegionId] = battleState.attacker.id;
            battleState = null;
        } else if (sameId(battleState.attacker.id, kicked.id)) {
            battleState = null;
        }
    }

    const players = state.players.map(p => (sameId(p.id, kicked.id) ? { ...p, isEliminated: true, nuclearDeploymentActive: false } : p));
    const owners = { ...state.owners, ...overrides };
    const theirs = Object.keys(owners).filter(r => sameId(owners[r], kicked.id));
    const active = players.filter(p => !p.isEliminated);
    const mode = state.settings.abandonmentMode;
    if (mode === 'redistribute' && active.length > 0) {
        shuffled(theirs, random).forEach((r, i) => { owners[r] = active[i % active.length].id; });
    } else {
        theirs.forEach(r => { owners[r] = null; });
    }

    const kickedIdx = state.players.findIndex(p => sameId(p.id, kicked.id));
    const turnOrder = state.turnOrder.filter(i => i !== kickedIdx);
    // Las ofensivas que esperaban defensa y lo involucran se anulan.
    const dropped = (state.pendingDefenses ?? []).filter(b => sameId(b.attacker.id, kicked.id) || sameId(b.defender.id, kicked.id));
    const pendingDefenses = (state.pendingDefenses ?? []).filter(b => !dropped.includes(b));
    let next: GameState = { ...state, players, owners, battleState, turnOrder, pendingDefenses };
    next = { ...next, notifications: next.notifications.filter(n => !(n.whileBattle && n.battleId && dropped.some(b => b.id === n.battleId))) };

    if (sameId(currentPlayer(state)?.id, kicked.id) && state.roundPhase === 'ACTION') {
        // Le toca al que seguía; si el expulsado era el último de la ronda, la ronda termina.
        let pos = state.turnOrderIndex;
        while (pos < turnOrder.length && players[turnOrder[pos]]?.isEliminated) pos++;
        next = pos < turnOrder.length
            ? { ...next, turnOrderIndex: pos, currentPlayerIndex: turnOrder[pos], usedAttackSources: [] }
            : { ...next, roundPhase: 'RESOLUTION', usedAttackSources: [] };
    } else if (sameId(currentPlayer(state)?.id, kicked.id) && state.roundPhase === 'PRODUCTION') {
        next = { ...next, turnOrderIndex: 0, currentPlayerIndex: turnOrder[0] ?? 0 };
    } else if (state.roundPhase !== 'RESOLUTION') {
        const kickedPos = state.turnOrder.indexOf(kickedIdx);
        if (kickedPos !== -1 && kickedPos < state.turnOrderIndex) next = { ...next, turnOrderIndex: Math.max(0, state.turnOrderIndex - 1) };
    }
    next = { ...next, productionReadyIds: next.productionReadyIds.filter(id => !sameId(id, kicked.id)) };
    // Si el expulsado era el único que faltaba marcar LISTO, arranca la ronda.
    if (next.roundPhase === 'PRODUCTION') {
        const act = next.players.filter(p => !p.isEliminated).map(p => String(p.id));
        if (act.length && act.every(id => next.productionReadyIds.includes(id))) next = { ...next, roundPhase: 'ACTION', productionReadyIds: [] };
    }
    return ok(notify(next, {
        type: 'NEUTRALIZED',
        title: 'JUGADOR EXPULSADO',
        message: `EL COMANDANTE ${kicked.name.toUpperCase()} HA SIDO EXPULSADO. SUS REGIONES AHORA SON ${mode === 'neutralize' ? 'NEUTRALES' : 'ADMINISTRADAS POR EL RESTO'}.`,
        color: '#ff4444',
    }));
}

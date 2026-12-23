/**
 * Comandos — lo ÚNICO que un cliente puede pedirle al servidor.
 *
 * Un comando expresa una INTENCIÓN ("atacar X desde Y", "jugar esta carta"),
 * nunca un estado resultante. El servidor identifica quién lo manda (por su
 * asiento, no por lo que diga el mensaje), lo valida contra las reglas, lo
 * ejecuta con su propio azar y recalcula los invariantes (reconcile).
 *
 * El motor es puro y no depende del transporte (Colyseus, HTTP, etc.).
 */

import type { GameState } from '../game/state';
import { fail, currentPlayer, sameId, type EngineContext, type EngineResult } from './helpers';
import { attack, playCard, nextRound, closeBattle, useBattleSupplies } from './combat';
import { produceSupply, setProductionReady, endTurn, settleRound, forceActionPhase, reopenProduction, endGame, setEndgameChoice, kickPlayer } from './turn';
import { proposeTreaty, respondTreaty, cancelTreaty } from './treaties';
import {
    activateMission, expireTurnBonuses, generateNuclearDesign, extractMineral, constructSilo,
    assignSiloFuel, initiateDeployment, createEspionageNetwork, executeEspionage, type MissionInput,
} from './actions';
import { reconcile } from './reconcile';
import { commitBattle, onPendingBattle } from './committed';
import { applyDeadlines, syncDeadline } from './deadlines';

export type Command =
    // Preturno
    | { type: 'PRODUCE_SUPPLY'; techId: string; rawId: string }
    | { type: 'SET_PRODUCTION_READY'; ready: boolean }
    // Turno
    | { type: 'END_TURN' }
    // Combate
    | { type: 'ATTACK'; sourceId: string; targetId: string }
    | { type: 'BATTLE_PLAY_CARD'; cardId: string }
    | { type: 'BATTLE_NEXT_ROUND' }
    | { type: 'BATTLE_USE_SUPPLIES'; supplyIds: string[]; battleId?: string }
    | { type: 'BATTLE_CLOSE' }
    | { type: 'BATTLE_COMMIT'; cardIds: string[]; battleId?: string }
    // Misiones
    | ({ type: 'ACTIVATE_MISSION' } & { missionId: string; baseRegionId?: string; techIds?: string[]; rawIds?: string[]; supplyIds?: string[]; cityName?: string; agency?: 'CIA' | 'MSS'; resourceType?: string })
    // Nuclear
    | { type: 'GENERATE_NUCLEAR_DESIGN'; regionId: string; techId: string; rawId: string }
    | { type: 'EXTRACT_MINERAL'; regionId: string; techId: string; ironId: string; waterId: string }
    | { type: 'CONSTRUCT_SILO'; regionId: string; techLightId: string; techHeavyId: string; techElecId: string; ironId: string; alumId: string; semiId: string }
    | { type: 'ASSIGN_SILO_FUEL'; siloId: string; fuelCardId: string }
    | { type: 'INITIATE_DEPLOYMENT'; siloId: string }
    | { type: 'SET_ENDGAME_CHOICE'; choice: 'victory' | 'destruction' }
    // Espionaje
    | { type: 'CREATE_ESPIONAGE_NETWORK'; hqId: string; techId: string; semiId: string }
    | { type: 'EXECUTE_ESPIONAGE'; cardId: string; targetPlayerId: string | number; infoType: 'silos' | 'mineral' }
    // Tratados
    | { type: 'PROPOSE_TREATY'; treatyId?: string; targetPlayerId?: string | number; clauses: unknown[] }
    | { type: 'RESPOND_TREATY'; treatyId: string; accept: boolean }
    | { type: 'CANCEL_TREATY'; treatyId: string }
    // Anfitrión
    | { type: 'FORCE_ACTION_PHASE' }
    | { type: 'REOPEN_PRODUCTION' }
    | { type: 'KICK_PLAYER'; playerId: string | number }
    | { type: 'END_GAME' }
    // Interfaz: lo que el jugador ya vio (informes cerrados, último aviso).
    | { type: 'MARK_SEEN'; reportIds?: string[]; noticeId?: number };

export type CommandType = Command['type'];

/** Comandos que siguen permitidos con la partida terminada. */
const ALLOWED_AFTER_END: ReadonlySet<CommandType> = new Set(['SET_ENDGAME_CHOICE', 'END_GAME', 'BATTLE_CLOSE', 'MARK_SEEN']);

/**
 * ¿El comando de batalla va a una ofensiva que espera defensa? Si trae
 * `battleId`, esa; si no, y no hay batalla en curso propia, la primera que
 * tiene que defender este jugador (clientes viejos que no mandan el id).
 */
function pendingFor(state: GameState, actorId: unknown, battleId: unknown): string | null {
    const list = state.pendingDefenses ?? [];
    if (typeof battleId === 'string' && list.some(b => b.id === battleId)) return battleId;
    if (battleId != null) return null;
    const b = state.battleState;
    if (b && (sameId(b.attacker.id, actorId) || sameId(b.defender.id, actorId))) return null;
    return list.find(p => sameId(p.defender.id, actorId))?.id ?? null;
}

/** Guarda en el servidor lo que el jugador ya cerró, así no se le repite en otro dispositivo. */
function markSeen(state: GameState, actorId: unknown, reportIds: unknown, noticeId: unknown): EngineResult {
    if (!state.players.some(p => sameId(p.id, actorId))) return fail('Jugador inválido.');
    const key = String(actorId);
    const prev = state.seen?.[key] ?? { reports: [], notice: 0 };
    const ids = Array.isArray(reportIds) ? reportIds.filter((x): x is string => typeof x === 'string' && state.battleReports.some(r => r.id === x)) : [];
    const notice = typeof noticeId === 'number' && Number.isFinite(noticeId) ? Math.max(prev.notice, Math.floor(noticeId)) : prev.notice;
    const reports = [...new Set([...prev.reports, ...ids])].slice(-50);
    if (notice === prev.notice && reports.length === prev.reports.length) return { ok: true, state };
    return { ok: true, state: { ...state, seen: { ...(state.seen ?? {}), [key]: { reports, notice } } } };
}

function run(state: GameState, actorId: unknown, c: any, ctx: EngineContext): EngineResult {
    switch (c.type as CommandType) {
        case 'PRODUCE_SUPPLY': return produceSupply(state, actorId, c.techId, c.rawId, ctx);
        case 'SET_PRODUCTION_READY': return setProductionReady(state, actorId, !!c.ready);
        case 'END_TURN': {
            const r = endTurn(state, actorId, ctx);
            return r.ok ? { ok: true, state: { ...r.state, players: expireTurnBonuses(r.state, actorId).players } } : r;
        }
        case 'ATTACK': return attack(state, actorId, c.sourceId, c.targetId, ctx.random);
        case 'BATTLE_PLAY_CARD': return playCard(state, actorId, c.cardId);
        case 'BATTLE_NEXT_ROUND': return nextRound(state, actorId);
        case 'BATTLE_USE_SUPPLIES': {
            const pendingId = pendingFor(state, actorId, c.battleId);
            return pendingId ? onPendingBattle(state, pendingId, s => useBattleSupplies(s, actorId, c.supplyIds)) : useBattleSupplies(state, actorId, c.supplyIds);
        }
        case 'BATTLE_CLOSE': return closeBattle(state, actorId);
        case 'BATTLE_COMMIT': {
            const pendingId = pendingFor(state, actorId, c.battleId);
            return pendingId
                ? onPendingBattle(state, pendingId, s => commitBattle(s, actorId, c.cardIds, ctx.now, ctx.random))
                : commitBattle(state, actorId, c.cardIds, ctx.now, ctx.random);
        }
        case 'ACTIVATE_MISSION': return activateMission(state, actorId, c as MissionInput, ctx);
        case 'GENERATE_NUCLEAR_DESIGN': return generateNuclearDesign(state, actorId, c.regionId, c.techId, c.rawId, ctx);
        case 'EXTRACT_MINERAL': return extractMineral(state, actorId, c.regionId, c, ctx);
        case 'CONSTRUCT_SILO': return constructSilo(state, actorId, c.regionId, c, ctx);
        case 'ASSIGN_SILO_FUEL': return assignSiloFuel(state, actorId, c.siloId, c.fuelCardId);
        case 'INITIATE_DEPLOYMENT': return initiateDeployment(state, actorId, c.siloId);
        case 'SET_ENDGAME_CHOICE': return setEndgameChoice(state, actorId, c.choice);
        case 'CREATE_ESPIONAGE_NETWORK': return createEspionageNetwork(state, actorId, c.hqId, c.techId, c.semiId, ctx);
        case 'EXECUTE_ESPIONAGE': return executeEspionage(state, actorId, c.cardId, c.targetPlayerId, c.infoType, ctx);
        case 'PROPOSE_TREATY': return proposeTreaty(state, actorId, c, ctx);
        case 'RESPOND_TREATY': return respondTreaty(state, actorId, c.treatyId, !!c.accept, ctx);
        case 'CANCEL_TREATY': return cancelTreaty(state, actorId, c.treatyId);
        case 'FORCE_ACTION_PHASE': return forceActionPhase(state, actorId);
        case 'REOPEN_PRODUCTION': return reopenProduction(state, actorId);
        case 'KICK_PLAYER': return kickPlayer(state, actorId, c.playerId, ctx.random);
        case 'END_GAME': return endGame(state, actorId);
        case 'MARK_SEEN': return markSeen(state, actorId, c.reportIds, c.noticeId);
        default: return fail('Comando desconocido.');
    }
}

/**
 * Punto ÚNICO de autoridad. `actorId` lo determina el servidor (el asiento de
 * la conexión), nunca el contenido del comando.
 */
export function executeCommand(state: GameState, actorId: string | number, command: unknown, ctx: EngineContext): EngineResult {
    if (!command || typeof command !== 'object' || typeof (command as any).type !== 'string') return fail('Comando inválido.');
    const c = command as Command;
    if (!state.gameStarted) return fail('La partida no empezó.');
    // Correspondencia: antes de actuar, se aplican los plazos que hayan vencido.
    state = applyDeadlines(state, ctx.now, ctx.random);
    if ((state.winner || state.gameOver) && !ALLOWED_AFTER_END.has(c.type)) return fail('La partida terminó.');
    // Mientras hay una batalla, sólo se juegan comandos de batalla (y los del anfitrión).
    if (state.battleState && !c.type.startsWith('BATTLE_') && !['KICK_PLAYER', 'END_GAME', 'MARK_SEEN'].includes(c.type)) {
        const inBattle = sameId(state.battleState.attacker.id, actorId) || sameId(state.battleState.defender.id, actorId);
        if (inBattle || c.type === 'ATTACK' || c.type === 'END_TURN') return fail('Hay una batalla en curso.');
    }
    const result = run(state, actorId, c, ctx);
    if (!result.ok) return result;
    // Quien se quedó sin países queda eliminado; si se resolvió la última defensa de una ronda terminada, se abre el año nuevo.
    const resolved = settleRound(reconcile(state, result.state), ctx.random);
    return { ok: true, state: syncDeadline(state, resolved, ctx.now) };
}

export function isMyTurn(state: GameState, playerId: unknown): boolean {
    return sameId(currentPlayer(state)?.id, playerId);
}

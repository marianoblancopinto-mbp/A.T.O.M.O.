import type { MissionNotification } from '@atomo/shared';
import type { Tone } from './components';

const TONE_BY_TYPE: Record<MissionNotification['type'], Tone> = {
    CONQUEST: 'default',
    SECONDARY_MISSION: 'mission',
    ESPIONAJE: 'intel',
    NUCLEAR_DESIGN: 'nuclear',
    NUCLEAR_ALERT: 'nuclear',
    NEUTRALIZED: 'danger',
    ROUTE_BROKEN: 'warn',
    ROUTE_RESTORED: 'default',
    GAME_OVER: 'default',
};

/** Una batalla se pinta según te toque: perder algo propio es rojo, ganarlo es verde. */
export function toneFor(n: MissionNotification, me: unknown): Tone {
    const mine = (id: unknown) => id != null && me != null && String(id) === String(me);
    if (n.type === 'CONQUEST') return mine(n.defenderId) ? 'danger' : 'default';
    if (n.type === 'NEUTRALIZED' && (n.attackerId != null || n.defenderId != null)) return mine(n.attackerId) ? 'danger' : 'default';
    return TONE_BY_TYPE[n.type] ?? 'default';
}

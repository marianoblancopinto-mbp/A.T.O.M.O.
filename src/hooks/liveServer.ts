/**
 * Dónde está el servidor del modo EN VIVO (Colyseus).
 *
 * VITE_SERVER_URL: "ws://localhost:2567", "wss://host" o sólo "host" (se asume wss://).
 * Sin la variable, en desarrollo se usa el servidor local; en un sitio publicado
 * el modo en vivo queda "sin configurar" y se le dice eso al jugador, en vez de
 * intentar conectarse a su propia computadora y fallar con un error genérico.
 */

export const LIVE_NOT_CONFIGURED =
    'El modo en vivo todavía no está disponible en este sitio: falta conectar su servidor. Mientras tanto podés jugar por correspondencia.';
export const LIVE_UNREACHABLE =
    'No se pudo conectar con el servidor en vivo. Si estaba dormido puede tardar hasta un minuto en despertar: probá de nuevo.';

export function resolveServerUrl(raw: string | undefined, isDev: boolean): string | null {
    const value = (raw || '').trim();
    if (!value) return isDev ? 'ws://localhost:2567' : null;
    if (value.startsWith('ws://') || value.startsWith('wss://')) return value;
    return `wss://${value}`;
}

const NETWORK_ERROR = /failed to fetch|networkerror|websocket|econnrefused|load failed/i;

/** Mensaje para el jugador cuando falla crear o unirse a una partida en vivo. */
export function liveErrorMessage(e: unknown): string {
    const msg = (e as { message?: unknown } | null)?.message;
    // Si el servidor respondió (sala llena, inexistente…), su mensaje sirve. Si no
    // respondió, el error viene vacío o con un texto técnico del navegador.
    if (typeof msg === 'string' && msg.trim() && !NETWORK_ERROR.test(msg)) return msg;
    return LIVE_UNREACHABLE;
}

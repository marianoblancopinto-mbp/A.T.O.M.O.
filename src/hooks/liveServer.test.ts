import { describe, it, expect } from 'vitest';
import { resolveServerUrl, liveErrorMessage, LIVE_UNREACHABLE } from './liveServer';

describe('servidor del modo en vivo', () => {
    it('en un sitio publicado sin VITE_SERVER_URL queda sin configurar', () => {
        expect(resolveServerUrl(undefined, false)).toBeNull();
        expect(resolveServerUrl('  ', false)).toBeNull();
    });
    it('en desarrollo usa el servidor local', () => {
        expect(resolveServerUrl(undefined, true)).toBe('ws://localhost:2567');
    });
    it('acepta el host solo o la URL completa', () => {
        expect(resolveServerUrl('atomo.onrender.com', false)).toBe('wss://atomo.onrender.com');
        expect(resolveServerUrl('ws://10.0.0.2:2567', false)).toBe('ws://10.0.0.2:2567');
    });
    it('traduce los errores de red a un mensaje claro y deja pasar los del servidor', () => {
        expect(liveErrorMessage(new Error(''))).toBe(LIVE_UNREACHABLE);
        expect(liveErrorMessage({ type: 'error' })).toBe(LIVE_UNREACHABLE);
        expect(liveErrorMessage(new TypeError('Failed to fetch'))).toBe(LIVE_UNREACHABLE);
        expect(liveErrorMessage(new Error('La sala está llena.'))).toBe('La sala está llena.');
    });
});

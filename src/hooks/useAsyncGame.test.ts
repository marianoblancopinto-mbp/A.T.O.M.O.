import { describe, it, expect } from 'vitest';
import { storageKey, isAsyncGameId } from './useAsyncGame';

describe('correspondencia en el navegador', () => {
    it('sin ?seat usa las claves de siempre (no se pierden partidas guardadas)', () => {
        expect(storageKey('atomo_async_current', '')).toBe('atomo_async_current');
    });
    it('con ?seat cada pestaña guarda su propio asiento', () => {
        expect(storageKey('atomo_async_token_cabc1234', '2')).toBe('seat_2_atomo_async_token_cabc1234');
        expect(storageKey('x', '1')).not.toBe(storageKey('x', '2'));
    });
    it('reconoce los códigos de partida por correspondencia', () => {
        expect(isAsyncGameId('cwtwf7gdm')).toBe(true);
        expect(isAsyncGameId('AbC123')).toBe(false);
    });
});

import { describe, it, expect } from 'vitest';
import { toneFor } from './toastTone';
import type { MissionNotification } from '@atomo/shared';

const n = (p: Partial<MissionNotification>): MissionNotification => ({ id: 1, type: 'CONQUEST', title: '', message: '', color: '', ...p });

describe('color de los avisos de batalla', () => {
    it('que me conquisten un país es rojo; conquistar yo es verde', () => {
        expect(toneFor(n({ attackerId: 'b', defenderId: 'a' }), 'a')).toBe('danger');
        expect(toneFor(n({ attackerId: 'a', defenderId: 'b' }), 'a')).toBe('default');
        expect(toneFor(n({ attackerId: 'b', defenderId: 'c' }), 'a')).toBe('default');
    });
    it('un ataque mío repelido es rojo; resistir yo es verde', () => {
        expect(toneFor(n({ type: 'NEUTRALIZED', attackerId: 'a', defenderId: 'b' }), 'a')).toBe('danger');
        expect(toneFor(n({ type: 'NEUTRALIZED', attackerId: 'b', defenderId: 'a' }), 'a')).toBe('default');
    });
    it('los demás avisos conservan su color', () => {
        expect(toneFor(n({ type: 'NUCLEAR_ALERT' }), 'a')).toBe('nuclear');
        expect(toneFor(n({ type: 'NEUTRALIZED' }), 'a')).toBe('danger');
    });
});

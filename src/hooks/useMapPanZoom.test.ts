import { describe, it, expect } from 'vitest';
import { viewBoxFor, initialZoom, MAP_W, MAP_H } from './useMapPanZoom';

describe('mapa en pantallas chicas', () => {
    it('en computadora arranca mostrando el mapa entero', () => {
        expect(initialZoom(1280, 700)).toBe(1);
        const vb = viewBoxFor(1280, 700, { z: 1, cx: MAP_W / 2, cy: MAP_H / 2 });
        expect(vb.w).toBeGreaterThanOrEqual(MAP_W - 0.01);
    });

    it('en un celular vertical arranca agrandado y se puede mover de lado a lado', () => {
        const [w, h] = [390, 640];
        const z = initialZoom(w, h);
        expect(z).toBeGreaterThan(2);
        const centro = viewBoxFor(w, h, { z, cx: MAP_W / 2, cy: MAP_H / 2 });
        expect(centro.w).toBeLessThan(MAP_W / 2);
        // Arrastrar a la izquierda del todo: llega al borde y no se pasa.
        const izq = viewBoxFor(w, h, { z, cx: -5000, cy: MAP_H / 2 });
        expect(izq.x).toBeCloseTo(0);
        const der = viewBoxFor(w, h, { z, cx: 99999, cy: MAP_H / 2 });
        expect(der.x + der.w).toBeCloseTo(MAP_W);
    });

    it('pellizcar no achica por debajo del mapa entero ni agranda sin límite', () => {
        expect(viewBoxFor(390, 640, { z: 0.1, cx: 0, cy: 0 }).view.z).toBe(1);
        expect(viewBoxFor(390, 640, { z: 99, cx: 0, cy: 0 }).view.z).toBe(5);
    });
});

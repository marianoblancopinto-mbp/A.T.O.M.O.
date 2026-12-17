import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Mover y agrandar el mapa: arrastrar con un dedo (o el mouse), pellizcar con
 * dos dedos, rueda del mouse. Cambia el viewBox del SVG directamente, sin
 * volver a dibujar React en cada movimiento.
 *
 * En un celular vertical el mapa arranca agrandado para que se lea; se achica
 * pellizcando hasta verlo entero. Un toque que no arrastró sigue siendo un
 * click sobre el país.
 */
export const MAP_W = 1700.79;
export const MAP_H = 835;
const MAX_ZOOM = 5;
const PORTRAIT_ZOOM = 2.5;
const DRAG_THRESHOLD = 8;

interface View { z: number; cx: number; cy: number }

/** Viewbox visible para un tamaño de pantalla (px) y una vista. */
export function viewBoxFor(w: number, h: number, v: View): { x: number; y: number; w: number; h: number; view: View } {
    const fit = Math.min(w / MAP_W, h / MAP_H) || 1;
    const z = Math.min(MAX_ZOOM, Math.max(1, v.z));
    const vw = w / (fit * z);
    const vh = h / (fit * z);
    const clamp = (c: number, span: number, total: number) => (span >= total ? total / 2 : Math.min(total - span / 2, Math.max(span / 2, c)));
    const cx = clamp(v.cx, vw, MAP_W);
    const cy = clamp(v.cy, vh, MAP_H);
    return { x: cx - vw / 2, y: cy - vh / 2, w: vw, h: vh, view: { z, cx, cy } };
}

/** Zoom inicial: celular vertical arranca agrandado (sin pasarse de llenar el alto). */
export function initialZoom(w: number, h: number): number {
    if (w <= 0 || h <= 0 || h <= w) return 1;
    const fillHeight = (h / MAP_H) / (w / MAP_W);
    return Math.max(1, Math.min(PORTRAIT_ZOOM, fillHeight));
}

export function useMapPanZoom(ref: React.RefObject<SVGSVGElement | null>) {
    const view = useRef<View | null>(null);
    const size = useRef({ w: 0, h: 0 });
    const pointers = useRef(new Map<number, { x: number; y: number }>());
    const gesture = useRef<{ startX: number; startY: number; moved: boolean; pinch?: { dist: number; z: number } } | null>(null);
    const suppressClick = useRef(false);

    const apply = useCallback((next: View) => {
        const svg = ref.current;
        const { w, h } = size.current;
        if (!svg || !w || !h) return;
        const vb = viewBoxFor(w, h, next);
        view.current = vb.view;
        svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    }, [ref]);

    // Mantiene el punto de pantalla (px, py) sobre el mismo lugar del mapa al cambiar el zoom.
    const zoomAt = useCallback((px: number, py: number, z: number) => {
        const v = view.current;
        const { w, h } = size.current;
        if (!v || !w || !h) return;
        const cur = viewBoxFor(w, h, v);
        const mx = cur.x + (px / w) * cur.w;
        const my = cur.y + (py / h) * cur.h;
        const nz = Math.min(MAX_ZOOM, Math.max(1, z));
        const fit = Math.min(w / MAP_W, h / MAP_H) || 1;
        const vw = w / (fit * nz), vh = h / (fit * nz);
        apply({ z: nz, cx: mx - (px / w) * vw + vw / 2, cy: my - (py / h) * vh + vh / 2 });
    }, [apply]);

    useLayoutEffect(() => {
        const svg = ref.current;
        if (!svg) return;
        const measure = () => {
            const r = svg.getBoundingClientRect();
            if (!r.width || !r.height) {
                svg.setAttribute('viewBox', `0 0 ${MAP_W} ${MAP_H}`);
                return;
            }
            const first = !view.current || !size.current.w;
            size.current = { w: r.width, h: r.height };
            apply(first ? { z: initialZoom(r.width, r.height), cx: MAP_W / 2, cy: MAP_H / 2 } : view.current!);
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(measure);
        ro.observe(svg);
        return () => ro.disconnect();
    }, [ref, apply]);

    // La rueda necesita un listener no pasivo para no mover la página.
    useEffect(() => {
        const svg = ref.current;
        if (!svg) return;
        const onWheel = (e: WheelEvent) => {
            if (!view.current) return;
            e.preventDefault();
            const r = svg.getBoundingClientRect();
            zoomAt(e.clientX - r.left, e.clientY - r.top, view.current.z * Math.exp(-e.deltaY * 0.0015));
        };
        svg.addEventListener('wheel', onWheel, { passive: false });
        return () => svg.removeEventListener('wheel', onWheel);
    }, [ref, zoomAt]);

    const local = (e: React.PointerEvent) => {
        const r = ref.current!.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const pinchState = () => {
        const [a, b] = [...pointers.current.values()];
        return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    };

    const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const p = local(e);
        pointers.current.set(e.pointerId, p);
        if (pointers.current.size === 1) {
            suppressClick.current = false;
            gesture.current = { startX: p.x, startY: p.y, moved: false };
        } else if (pointers.current.size === 2 && gesture.current && view.current) {
            gesture.current.moved = true;
            gesture.current.pinch = { dist: pinchState().dist || 1, z: view.current.z };
        }
    };

    const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
        const prev = pointers.current.get(e.pointerId);
        const g = gesture.current;
        if (!prev || !g || !view.current) return;
        const p = local(e);
        pointers.current.set(e.pointerId, p);
        if (pointers.current.size >= 2 && g.pinch) {
            const { dist, mid } = pinchState();
            zoomAt(mid.x, mid.y, g.pinch.z * (dist / g.pinch.dist));
            return;
        }
        if (!g.moved && Math.hypot(p.x - g.startX, p.y - g.startY) < DRAG_THRESHOLD) return;
        g.moved = true;
        const { w, h } = size.current;
        const cur = viewBoxFor(w, h, view.current);
        apply({ ...view.current, cx: view.current.cx - (p.x - prev.x) * (cur.w / w), cy: view.current.cy - (p.y - prev.y) * (cur.h / h) });
    };

    const onPointerEnd = (e: React.PointerEvent<SVGSVGElement>) => {
        if (!pointers.current.delete(e.pointerId)) return;
        const g = gesture.current;
        if (g?.moved) suppressClick.current = true;
        if (pointers.current.size === 1 && g) {
            // Queda un dedo después de pellizcar: sigue arrastrando desde ahí, sin volver a pellizcar.
            const [rest] = [...pointers.current.values()];
            gesture.current = { startX: rest.x, startY: rest.y, moved: true };
        } else if (pointers.current.size === 0) {
            gesture.current = null;
        }
    };

    // Un arrastre no es un toque: no selecciona el país donde terminó.
    const onClickCapture = (e: React.MouseEvent<SVGSVGElement>) => {
        if (suppressClick.current) {
            e.stopPropagation();
            e.preventDefault();
            suppressClick.current = false;
        }
    };

    return {
        onPointerDown,
        onPointerMove,
        onPointerUp: onPointerEnd,
        onPointerCancel: onPointerEnd,
        onPointerLeave: onPointerEnd,
        onClickCapture,
    };
}

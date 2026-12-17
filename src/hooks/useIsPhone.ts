import { useEffect, useState } from 'react';

/** Celular: pantalla angosta, o acostada (poca altura). */
export const PHONE_QUERY = '(max-width: 768px), (max-height: 500px)';

export function useIsPhone(query: string = PHONE_QUERY): boolean {
    const [phone, setPhone] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
    useEffect(() => {
        const mq = window.matchMedia?.(query);
        if (!mq) return;
        const on = () => setPhone(mq.matches);
        on();
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, [query]);
    return phone;
}

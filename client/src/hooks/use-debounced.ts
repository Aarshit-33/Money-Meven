import { useEffect, useState } from 'react';

/** The value after it has stopped changing, so a search isn't sent for every letter. */
export function useDebounced<T>(value: T, delay = 300): T {
    const [settled, setSettled] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => setSettled(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);
    return settled;
}

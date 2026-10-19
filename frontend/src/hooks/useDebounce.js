import { useState, useEffect } from "react";
/**
 * Custom hook to debounce any value (e.g., search query input).
 *
 * @param value The value to debounce
 * @param delay Delay in milliseconds (default 300ms)
 * @returns The debounced value
 */
export function useDebounce(value, delay = 300) {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        return () => {
            clearTimeout(timer);
        };
    }, [value, delay]);
    return debouncedValue;
}
export default useDebounce;

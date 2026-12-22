import { useEffect, useState } from 'react';

/**
 * Delays updating a value until the user stops changing it for `delayMs`.
 * Prevents excessive API requests while typing in search inputs.
 */
export function useDebouncedValue<T>(value: T, delayMs: number = 300): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

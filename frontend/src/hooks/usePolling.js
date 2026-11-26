import { useEffect, useRef } from 'react';

export function usePolling(callback, delay = 3000, enabled = true) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(() => {
      callbackRef.current();
    }, delay);
    return () => clearInterval(timer);
  }, [delay, enabled]);
}

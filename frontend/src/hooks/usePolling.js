import { useEffect, useRef } from 'react';

export function usePolling(callback, delay = 3000, enabled = true) {
  const callbackRef = useRef(callback);
  const inFlightRef = useRef(false);
  callbackRef.current = callback;

  useEffect(() => {
    if (!enabled) {
      inFlightRef.current = false;
      return undefined;
    }

    const tick = async () => {
      if (inFlightRef.current) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      inFlightRef.current = true;
      try {
        await callbackRef.current();
      } finally {
        inFlightRef.current = false;
      }
    };

    const timer = setInterval(tick, delay);
    return () => clearInterval(timer);
  }, [delay, enabled]);
}

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Calls `fetcher` now, then again every `interval` ms (and when the tab becomes visible again).
 * `interval` may be a number or a function of the latest data, so a page can poll faster while a job is running.
 * Pass `interval = 0` to disable the timer.
 */
export function usePolling(fetcher, interval = 8000) {
  const [state, setState] = useState({ data: null, error: null, loading: true, updatedAt: null });
  const fetcherRef = useRef(fetcher);
  const intervalRef = useRef(interval);
  const dataRef = useRef(null);
  const timerRef = useRef(null);
  const aliveRef = useRef(true);
  fetcherRef.current = fetcher;
  intervalRef.current = interval;

  const schedule = useCallback(() => {
    clearTimeout(timerRef.current);
    const ms = typeof intervalRef.current === 'function' ? intervalRef.current(dataRef.current) : intervalRef.current;
    if (ms > 0 && aliveRef.current) timerRef.current = setTimeout(() => load(), ms);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await fetcherRef.current();
      if (!aliveRef.current) return;
      dataRef.current = data;
      setState({ data, error: null, loading: false, updatedAt: new Date() });
    } catch (error) {
      if (!aliveRef.current) return;
      setState((s) => ({ ...s, error, loading: false, updatedAt: new Date() }));
    }
    schedule();
  }, [schedule]);

  useEffect(() => {
    aliveRef.current = true;
    load();
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      aliveRef.current = false;
      clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [load]);

  return { ...state, refresh: load };
}

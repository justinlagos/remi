"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";

export type QueryState<T> = { data: T | undefined; error: Error | null; loading: boolean; reload: () => void };

type Settled<T> = { key: string; data: T | undefined; error: Error | null };

/**
 * Runs an async loader whenever `deps` change and ignores results from stale runs.
 * While a new run is in flight, `data` keeps the previous value and `loading` is true.
 * `deps` must be JSON-serialisable.
 */
export function useQuery<T>(loader: () => Promise<T>, deps: unknown[]): QueryState<T> {
  const [tick, setTick] = useState(0);
  const key = JSON.stringify([deps, tick]);
  const [settled, setSettled] = useState<Settled<T>>({ key: "", data: undefined, error: null });
  const run = useEffectEvent(loader);

  useEffect(() => {
    let current = true;
    // Promise.resolve().then also catches a loader that throws before returning a promise.
    Promise.resolve().then(() => run()).then(
      (data) => { if (current) setSettled({ key, data, error: null }); },
      (reason: unknown) => {
        if (current) setSettled((previous) => ({ key, data: previous.data, error: reason instanceof Error ? reason : new Error("Something went wrong.") }));
      },
    );
    return () => { current = false; };
  }, [key]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const loading = settled.key !== key;
  return { data: settled.data, error: loading ? null : settled.error, loading, reload };
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

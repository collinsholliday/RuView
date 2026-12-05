/**
 * AFTERLIGHT — React binding for the session store.
 */

import { useState, useEffect } from 'react';
import { createStore } from './store';

export const store = createStore();

export type AfterlightStore = ReturnType<typeof createStore>;

export const useStore = <T>(selector: (s: AfterlightStore) => T): T => {
  const [value, setValue] = useState(() => selector(store));
  useEffect(() => {
    setValue(selector(store));
    const unsub = store.subscribe(() => setValue(selector(store)));
    return unsub;
  }, [selector]);
  return value;
};

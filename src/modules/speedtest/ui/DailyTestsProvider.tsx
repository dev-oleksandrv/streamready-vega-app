import React, {createContext, useContext, type ReactNode} from 'react';
import {useStore} from 'zustand';

import type {DailyTestsState, DailyTestsStore} from '../store/dailyTestsStore';

const DailyTestsContext = createContext<DailyTestsStore | null>(null);

export interface DailyTestsProviderProps {
  store: DailyTestsStore;
  children: ReactNode;
}

export const DailyTestsProvider = ({
  store,
  children,
}: DailyTestsProviderProps) => (
  <DailyTestsContext.Provider value={store}>
    {children}
  </DailyTestsContext.Provider>
);

export function useDailyTests<T>(selector: (state: DailyTestsState) => T): T {
  const store = useContext(DailyTestsContext);
  if (!store) {
    throw new Error('DailyTestsProvider is missing');
  }
  return useStore(store, selector);
}

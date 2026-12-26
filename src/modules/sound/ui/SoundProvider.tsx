import React, {createContext, useContext, type ReactNode} from 'react';
import {useStore} from 'zustand';

import type {SoundState, SoundStore} from '../store/soundStore';

const SoundContext = createContext<SoundStore | null>(null);

export interface SoundProviderProps {
  store: SoundStore;
  children: ReactNode;
}

export const SoundProvider = ({store, children}: SoundProviderProps) => (
  <SoundContext.Provider value={store}>{children}</SoundContext.Provider>
);

export function useSound<T>(selector: (state: SoundState) => T): T {
  const store = useContext(SoundContext);
  if (!store) {
    throw new Error('SoundProvider is missing');
  }
  return useStore(store, selector);
}

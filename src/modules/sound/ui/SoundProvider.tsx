import React, {createContext, useContext, useMemo, type ReactNode} from 'react';
import {useStore} from 'zustand';

import type {SoundPlayer} from '../domain/sound';
import type {SoundState, SoundStore} from '../store/soundStore';

interface SoundContextValue {
  store: SoundStore;
  player: SoundPlayer;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export interface SoundProviderProps extends SoundContextValue {
  children: ReactNode;
}

export const SoundProvider = ({
  store,
  player,
  children,
}: SoundProviderProps) => {
  const value = useMemo(() => ({store, player}), [store, player]);
  return (
    <SoundContext.Provider value={value}>{children}</SoundContext.Provider>
  );
};

function useSoundContext(): SoundContextValue {
  const value = useContext(SoundContext);
  if (!value) {
    throw new Error('SoundProvider is missing');
  }
  return value;
}

export function useSound<T>(selector: (state: SoundState) => T): T {
  return useStore(useSoundContext().store, selector);
}

export function useSoundPlayer(): SoundPlayer {
  return useSoundContext().player;
}

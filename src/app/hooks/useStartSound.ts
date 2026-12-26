import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';

import {useSound, useSoundPlayer, type LoadedSound} from '~/modules/sound';

/**
 * Keeps the `start` sound loaded while its button can be pressed; loading in
 * the press would be too late (ADR 0017). Returns what the press calls: it
 * never waits, and is silent if the sound isn't ready.
 */
export function useStartSound(canStart: boolean): () => void {
  const player = useSoundPlayer();
  const enabled = useSound((s) => s.enabled);
  const [foreground, setForeground] = useState(
    () => AppState.currentState !== 'background',
  );
  const loaded = useRef<LoadedSound | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) =>
      setForeground(next !== 'background'),
    );
    return () => subscription.remove();
  }, []);

  const wanted = canStart && enabled && foreground;
  useEffect(() => {
    if (!wanted) {
      return;
    }
    const sound = player.load('start');
    loaded.current = sound;
    return () => {
      loaded.current = null;
      sound.close();
    };
  }, [wanted, player]);

  return useCallback(() => loaded.current?.play(), []);
}

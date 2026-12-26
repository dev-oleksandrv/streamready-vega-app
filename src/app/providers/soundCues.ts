import {AppState} from 'react-native';

import type {SoundPlayer, SoundStore} from '~/modules/sound';
import type {SessionStore, SpeedTestEngine} from '~/modules/speedtest';

/** The same player, but `play` is silent while Sound is off. */
export function whileSoundIsOn(
  player: SoundPlayer,
  sound: SoundStore,
): SoundPlayer {
  return {
    ...player,
    play: (name) => {
      if (sound.getState().enabled) {
        player.play(name);
      }
    },
  };
}

/**
 * Closes the player before the first connection to a test server opens, even
 * mid-sound. The engine knows nothing about it.
 */
export function withSilentMeasurement(
  engine: SpeedTestEngine,
  player: SoundPlayer,
): SpeedTestEngine {
  return {
    id: engine.id,
    run: ({signal, onEvent}) => {
      let measuring = false;
      return engine.run({
        signal,
        onEvent: (event) => {
          // `latency` is the first phase that opens a connection, right after this event.
          if (
            !measuring &&
            !signal.aborted &&
            !(event.type === 'phase' && event.phase === 'locating')
          ) {
            measuring = true;
            player.close();
          }
          onEvent(event);
        },
      });
    },
  };
}

export interface SoundCueDeps {
  session: SessionStore;
  sound: SoundStore;
  player: SoundPlayer;
}

/**
 * Plays how a test ended; silence when the user stops it, leaves the app or
 * turns Sound off. Returns the unsubscribe.
 */
export function connectSoundCues({
  session,
  sound,
  player,
}: SoundCueDeps): () => void {
  const unsubscribe = [
    session.subscribe(({status}, prev) => {
      if (status === prev.status) {
        return;
      }
      if (status === 'done') {
        player.play('done');
      } else if (status === 'failed') {
        player.play('error');
      } else if (status === 'idle') {
        player.close();
      }
    }),
    sound.subscribe(({enabled}) => {
      if (!enabled) {
        player.close();
      }
    }),
  ];
  // Like the test itself: 'inactive' is only a system overlay.
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'background') {
      player.close();
    }
  });
  return () => {
    unsubscribe.forEach((off) => off());
    appState.remove();
    player.close();
  };
}

import {AppState} from 'react-native';

import type {SoundPlayer, SoundStore} from '~/modules/sound';
import type {SessionStore, SpeedTestEngine} from '~/modules/speedtest';

/** The same player, silent while Sound is off. */
export function whileSoundIsOn(
  player: SoundPlayer,
  sound: SoundStore,
): SoundPlayer {
  return {
    prepare: () => {
      if (sound.getState().enabled) {
        player.prepare();
      }
    },
    play: (name) => {
      if (sound.getState().enabled) {
        player.play(name);
      }
    },
    close: () => player.close(),
  };
}

/**
 * Sounds around a measurement, never during it: `start` once the run is under
 * way, silence before the first connection to a test server opens. The engine
 * knows nothing about it.
 */
export function withStartSound(
  engine: SpeedTestEngine,
  player: SoundPlayer,
): SpeedTestEngine {
  return {
    id: engine.id,
    run: ({signal, onEvent}) => {
      let measuring = false;
      const running = engine.run({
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
      // After run(): getting the player ready must not hold the test back.
      if (!measuring) {
        player.play('start');
      }
      return running;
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
  // After launch or after the switch is flipped, never in a press: loading the
  // media library takes the JS thread for over 100 ms.
  let warmUp = setTimeout(() => player.prepare(), 0);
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
      clearTimeout(warmUp);
      if (enabled) {
        warmUp = setTimeout(() => player.prepare(), 0);
      } else {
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
    clearTimeout(warmUp);
    unsubscribe.forEach((off) => off());
    appState.remove();
    player.close();
  };
}

import {createVegaSoundPlayer} from '~/modules/sound';
import {
  MAX_OPEN_MS,
  type MediaPlayerLike,
} from '~/modules/sound/player/vegaSoundPlayer';

class FakeMediaPlayer {
  src = '';
  closed = false;
  readonly play = jest.fn(async () => {});
  readonly initialize = jest.fn(async () => {});
  private readonly listeners = new Map<string, () => void>();

  addEventListener(type: string, listener: () => void) {
    this.listeners.set(type, listener);
  }
  emit(type: string) {
    this.listeners.get(type)?.();
  }
  deinitializeSync() {
    if (this.closed) {
      throw new Error('closed twice');
    }
    this.closed = true;
    return 'success';
  }
}

function setup(prepare: (player: FakeMediaPlayer) => void = () => {}) {
  const players: FakeMediaPlayer[] = [];
  const load = jest.fn(() => ({
    createPlayer: () => {
      const player = new FakeMediaPlayer();
      prepare(player);
      players.push(player);
      // The library's class has many more members than the player uses.
      return player as unknown as MediaPlayerLike;
    },
  }));
  return {sounds: createVegaSoundPlayer(load), load, players};
}

const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

describe('createVegaSoundPlayer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test.each(['start', 'done', 'error'] as const)(
    'plays the %s file once, then closes the player',
    async (name) => {
      const {sounds, players} = setup();
      sounds.play(name);
      await settle();
      expect(players[0].src).toBe(`/pkg/assets/sounds/${name}.flac`);
      expect(players[0].play).not.toHaveBeenCalled();
      players[0].emit('canplay');
      expect(players[0].play).toHaveBeenCalledTimes(1);
      expect(players[0].closed).toBe(false);
      players[0].emit('ended');
      expect(players[0].closed).toBe(true);
      expect(players).toHaveLength(1);
    },
  );

  it('close() before the player is ready loads and plays nothing', async () => {
    const {sounds, players} = setup();
    sounds.play('start');
    sounds.close();
    expect(players[0].closed).toBe(true);
    await settle();
    players[0].emit('canplay');
    expect(players[0].src).toBe('');
    expect(players[0].play).not.toHaveBeenCalled();
  });

  it('a new sound replaces the one still playing', async () => {
    const {sounds, players} = setup();
    sounds.play('error');
    sounds.play('start');
    expect(players[0].closed).toBe(true);
    await settle();
    // A late event of the old player must not close the new one.
    players[0].emit('ended');
    expect(players[1].closed).toBe(false);
    expect(players[1].src).toContain('start');
  });

  it('closes a player that never reports its end', async () => {
    const {sounds, players} = setup();
    sounds.play('done');
    await settle();
    jest.advanceTimersByTime(MAX_OPEN_MS);
    expect(players[0].closed).toBe(true);
  });

  test.each<[string, (player: FakeMediaPlayer) => void]>([
    [
      'initialize rejects',
      (p) => p.initialize.mockRejectedValue(new Error('x')),
    ],
    ['play rejects', (p) => p.play.mockRejectedValue(new Error('x'))],
    [
      'initialize throws',
      (p) =>
        p.initialize.mockImplementation(() => {
          throw new Error('x');
        }),
    ],
  ])('stays silent and does not retry when %s', async (_name, prepare) => {
    const {sounds, players} = setup(prepare);
    expect(() => sounds.play('done')).not.toThrow();
    await settle();
    players[0].emit('canplay');
    await settle();
    expect(players[0].closed).toBe(true);
    expect(players).toHaveLength(1);
  });

  it('an error event closes the player', async () => {
    const {sounds, players} = setup();
    sounds.play('done');
    await settle();
    players[0].emit('error');
    expect(players[0].closed).toBe(true);
    expect(players).toHaveLength(1);
  });

  describe('load()', () => {
    it('opens silently, stays open, and plays at once when asked', async () => {
      const {sounds, players} = setup();
      const loaded = sounds.load('start');
      await settle();
      expect(players[0].src).toBe('/pkg/assets/sounds/start.flac');
      players[0].emit('canplay');
      jest.advanceTimersByTime(10 * MAX_OPEN_MS);
      expect(players[0].closed).toBe(false);
      expect(players[0].play).not.toHaveBeenCalled();

      loaded.play();
      expect(players[0].play).toHaveBeenCalledTimes(1);
      loaded.play();
      expect(players[0].play).toHaveBeenCalledTimes(1);
      players[0].emit('ended');
      expect(players[0].closed).toBe(true);
      expect(players).toHaveLength(1);
    });

    it('stays silent when asked before it is ready, also later', async () => {
      const {sounds, players} = setup();
      const loaded = sounds.load('start');
      loaded.play();
      await settle();
      players[0].emit('canplay');
      expect(players[0].play).not.toHaveBeenCalled();
      loaded.close();
      expect(players[0].closed).toBe(true);
    });

    it('its close() leaves a playing sound alone; the player close() does not', async () => {
      const {sounds, players} = setup();
      const loaded = sounds.load('start');
      await settle();
      players[0].emit('canplay');
      loaded.play();
      loaded.close();
      expect(players[0].closed).toBe(false);
      sounds.close();
      expect(players[0].closed).toBe(true);
    });

    it('once replaced, it neither plays nor closes the next sound', async () => {
      const {sounds, players} = setup();
      const loaded = sounds.load('start');
      await settle();
      players[0].emit('canplay');
      sounds.play('done');
      expect(players[0].closed).toBe(true);
      loaded.play();
      loaded.close();
      expect(players[0].play).not.toHaveBeenCalled();
      expect(players[1].closed).toBe(false);
    });

    it('closes a played sound that never reports its end', async () => {
      const {sounds, players} = setup();
      const loaded = sounds.load('start');
      await settle();
      players[0].emit('canplay');
      loaded.play();
      jest.advanceTimersByTime(MAX_OPEN_MS);
      expect(players[0].closed).toBe(true);
    });

    it('a player that fails is closed; play() then does nothing', async () => {
      const {sounds, players} = setup();
      const loaded = sounds.load('start');
      await settle();
      players[0].emit('canplay');
      players[0].emit('error');
      expect(players[0].closed).toBe(true);
      loaded.play();
      expect(players[0].play).not.toHaveBeenCalled();
      expect(players).toHaveLength(1);
    });
  });

  it('a media library that fails to load only costs the sounds', () => {
    const sounds = createVegaSoundPlayer(() => {
      throw new Error('missing');
    });
    expect(() => {
      const loaded = sounds.load('start');
      loaded.play();
      loaded.close();
      sounds.play('done');
      sounds.close();
    }).not.toThrow();
  });
});

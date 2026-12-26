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

  it('prepare() opens and closes one player without a sound, once', async () => {
    const {sounds, load, players} = setup();
    expect(load).not.toHaveBeenCalled();
    sounds.prepare();
    await settle();
    expect(players[0].closed).toBe(false);
    players[0].emit('canplay');
    expect(players[0].closed).toBe(true);
    expect(players[0].play).not.toHaveBeenCalled();

    sounds.prepare();
    expect(players).toHaveLength(1);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('a sound does not wait for prepare() to finish', async () => {
    const {sounds, load, players} = setup();
    sounds.prepare();
    sounds.play('start');
    expect(players[0].closed).toBe(true);
    await settle();
    players[1].emit('canplay');
    expect(players[1].play).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);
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

  it('a media library that fails to load only costs the sounds', () => {
    const sounds = createVegaSoundPlayer(() => {
      throw new Error('missing');
    });
    expect(() => {
      sounds.prepare();
      sounds.play('start');
      sounds.close();
    }).not.toThrow();
  });
});

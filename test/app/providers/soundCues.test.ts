import {
  connectSoundCues,
  whileSoundIsOn,
  withStartSound,
} from '~/app/providers/soundCues';
import {
  createSessionStore,
  NativeNdt7Engine,
  type SpeedTestEngine,
} from '~/modules/speedtest';

import {emitAppState} from '../../support/fakeAppState';
import {createFakeEngine, TEST_RESULT} from '../../support/fakeEngine';
import {fakeNdt7Native} from '../../support/FakeNdt7Native';
import {
  jsonResponse,
  locateResponse,
  measurement,
  silentLogger,
} from '../../support/fixtures/ndt7';
import {createFakeSoundPlayer, createTestSoundStore} from '../../support/sound';

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await Promise.resolve();
  }
};

async function setup({enabled = true}: {enabled?: boolean} = {}) {
  const log: string[] = [];
  const fake = createFakeEngine();
  const sound = await createTestSoundStore(enabled);
  const {player: inner, prepared} = createFakeSoundPlayer(log);
  const player = whileSoundIsOn(inner, sound);
  const engine = (): SpeedTestEngine => {
    const real = fake.createEngine();
    return {
      id: real.id,
      run: (opts) => {
        log.push('run');
        return real.run(opts);
      },
    };
  };
  const session = createSessionStore({
    createEngine: () => withStartSound(engine(), player),
  });
  const disconnect = connectSoundCues({session, sound, player});
  return {session, sound, fake, log, prepared, disconnect};
}

describe('sound cues', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
    emitAppState('active');
  });

  it('plays start after the run began, nothing while measuring, done at the end', async () => {
    const {session, fake, log} = await setup();
    session.getState().start();
    expect(log).toEqual(['run', 'start']);
    fake.last().emit({type: 'phase', phase: 'locating'});
    expect(log).toEqual(['run', 'start']);

    fake.last().emit({type: 'phase', phase: 'latency'});
    expect(log).toEqual(['run', 'start', 'close']);

    fake.last().emit({type: 'server', server: TEST_RESULT.server});
    for (const direction of ['download', 'upload'] as const) {
      fake.last().emit({type: 'phase', phase: direction});
      fake
        .last()
        .emit({type: 'throughput', direction, bps: 1e6, elapsedMs: 500});
      jest.advanceTimersByTime(1000);
    }
    expect(log).toEqual(['run', 'start', 'close']);

    fake.last().resolve();
    await settle();
    expect(log).toEqual(['run', 'start', 'close', 'done']);
  });

  it('prepares the player after launch, or once Sound is turned on', async () => {
    const on = await setup();
    expect(on.prepared).not.toHaveBeenCalled();
    jest.advanceTimersByTime(0);
    expect(on.prepared).toHaveBeenCalledTimes(1);

    const off = await setup({enabled: false});
    jest.advanceTimersByTime(0);
    expect(off.prepared).not.toHaveBeenCalled();
    off.sound.getState().setEnabled(true);
    jest.advanceTimersByTime(0);
    expect(off.prepared).toHaveBeenCalledTimes(1);
  });

  it('plays error when the test fails, and start again on a retry', async () => {
    const {session, fake, log} = await setup();
    session.getState().start();
    fake.last().reject('no_servers');
    await settle();
    expect(log).toEqual(['run', 'start', 'error']);
    session.getState().start();
    expect(log).toEqual(['run', 'start', 'error', 'run', 'start']);
  });

  it('plays error once when the TV goes offline mid-test', async () => {
    const {session, log} = await setup();
    session.getState().start();
    session.getState().fail('network_lost');
    await settle();
    expect(log).toEqual(['run', 'start', 'error']);
  });

  it('is silent when the user stops the test', async () => {
    const {session, log} = await setup();
    session.getState().start();
    session.getState().stop();
    await settle();
    expect(log).toEqual(['run', 'start', 'close']);
  });

  it('closes the player when the app goes to the background', async () => {
    const {log} = await setup();
    emitAppState('inactive');
    expect(log).toEqual([]);
    emitAppState('background');
    expect(log).toEqual(['close']);
  });

  it('plays nothing while Sound is off', async () => {
    const {session, fake, log} = await setup({enabled: false});
    session.getState().start();
    fake.last().reject('timeout');
    await settle();
    session.getState().start();
    fake.last().resolve();
    await settle();
    expect(log.filter((entry) => entry !== 'close')).toEqual(['run', 'run']);
  });

  it('turning Sound off silences at once, turning it on works for the next cue', async () => {
    const {session, sound, log} = await setup();
    session.getState().start();
    sound.getState().setEnabled(false);
    expect(log).toEqual(['run', 'start', 'close']);
    sound.getState().setEnabled(true);
    session.getState().fail('timeout');
    expect(log).toEqual(['run', 'start', 'close', 'error']);
  });

  it('disconnect closes the player and stops listening', async () => {
    const {session, log, disconnect} = await setup();
    disconnect();
    expect(log).toEqual(['close']);
    session.getState().startCooldown(0, 1);
    emitAppState('background');
    expect(log).toEqual(['close']);
  });

  it('a run that measures at once gets no start sound', () => {
    const {player, log} = createFakeSoundPlayer();
    const instant: SpeedTestEngine = {
      id: 'instant',
      run: ({onEvent}) => {
        onEvent({type: 'phase', phase: 'latency'});
        return Promise.resolve(TEST_RESULT);
      },
    };
    withStartSound(instant, player).run({
      signal: new AbortController().signal,
      onEvent: () => {},
    });
    expect(log).toEqual(['close']);
  });

  it('with the ndt7 engine: closed before the first byte, opened after the last', async () => {
    const {player, log} = createFakeSoundPlayer();
    const sound = await createTestSoundStore();
    const fake = fakeNdt7Native();
    const native = {
      ...fake.native,
      start: (runId: number, direction: string, url: string) => {
        log.push(`${direction} opens`);
        fake.native.start(runId, direction, url);
      },
    };
    const session = createSessionStore({
      createEngine: () =>
        withStartSound(
          new NativeNdt7Engine({
            native,
            events: fake.events,
            fetch: jest.fn().mockResolvedValue(jsonResponse(locateResponse)),
            now: () => 1_000,
            clientVersion: '1.0.0',
            logger: silentLogger,
          }),
          player,
        ),
    });
    connectSoundCues({session, sound, player});

    session.getState().start();
    await jest.advanceTimersByTimeAsync(0);
    log.push('download ends');
    fake.done(fake.started[0].runId, {
      bytes: 1_000_000,
      elapsedMs: 1000,
      measurements: [measurement({MinRTT: 10_000, RTT: 40_000})],
    });
    await jest.advanceTimersByTimeAsync(0);
    log.push('upload ends');
    fake.done(fake.started[1].runId, {
      measurements: [
        measurement({BytesReceived: 500_000, ElapsedTime: 1_000_000}),
      ],
    });
    await jest.advanceTimersByTimeAsync(0);

    expect(session.getState().status).toBe('done');
    expect(log).toEqual([
      'start',
      'close',
      'download opens',
      'download ends',
      'upload opens',
      'upload ends',
      'done',
    ]);
  });
});

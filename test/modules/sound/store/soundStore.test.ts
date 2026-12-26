import {
  createSoundStore,
  hydrateSoundStore,
  SOUND_STORAGE_KEY,
} from '~/modules/sound';
import {createMemoryStorage, createMmkvStorage} from '~/shared/lib/storage';

async function hydrated(storage = createMemoryStorage()) {
  const store = createSoundStore(storage);
  await hydrateSoundStore(store);
  return store;
}

describe('soundStore', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('is on until the user turns it off', async () => {
    expect((await hydrated()).getState().enabled).toBe(true);
  });

  it('keeps the choice after a relaunch on the same MMKV backend', async () => {
    const data = new Map<string, string>();
    const backend = () => ({
      getString: (key: string) => data.get(key),
      set: (key: string, value: string) => {
        data.set(key, value);
      },
      delete: (key: string) => {
        data.delete(key);
      },
    });
    (await hydrated(createMmkvStorage(backend))).getState().setEnabled(false);
    const relaunched = await hydrated(createMmkvStorage(backend));
    expect(relaunched.getState().enabled).toBe(false);
    expect(JSON.parse(data.get(SOUND_STORAGE_KEY) ?? '{}')).toEqual({
      state: {enabled: false},
      version: 1,
    });
  });

  test.each([
    ['invalid json', '{oops'],
    ['no field', JSON.stringify({state: {}, version: 1})],
    ['no state', JSON.stringify({version: 1})],
    ['wrong type', JSON.stringify({state: {enabled: 'no'}, version: 1})],
  ])('is on with %s in storage, and can still be set', async (_name, raw) => {
    const store = await hydrated(
      createMemoryStorage({[SOUND_STORAGE_KEY]: raw}),
    );
    expect(store.getState().enabled).toBe(true);
    store.getState().setEnabled(false);
    expect(store.getState().enabled).toBe(false);
  });
});
